import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { db, RESERVED_NAME } from '../../lib/db'
import { fmtTime, mergeSettingsSafe, slotsForDate, todayYmd } from '../../lib/slots'
import { orderRows, queueState, withEta } from '../../lib/queue'
import { Icon } from '../../components/Illustrations'
import { Spinner, Toast } from '../../components/ui'
import { linkPatient } from './Appointments'
import { useRole } from './role'

const BN = '০১২৩৪৫৬৭৮৯'
const bn = (x) => String(x).replace(/\d/g, (d) => BN[d])
const label = (s) => (String(s).startsWith('W') ? `সরাসরি-${bn(String(s).slice(1))}` : bn(s))
// Big serial with a small "সরাসরি" tag for walk-ins, so it fits the narrow column.
const Serial = ({ s }) => (String(s).startsWith('W') ? <span className="walk-serial"><small>সরাসরি</small>{bn(String(s).slice(1))}</span> : bn(s))
const t = (hhmm) => fmtTime(hhmm, 'bn')
const since = (iso, now) => Math.max(0, Math.round((now - Date.parse(iso)) / 60000))

// Today's line for reception: one big "Next patient" button, walk-ins, "needs more time",
// reordering and the TV screen. The TV and the patients' queue page update from this.
export default function Line() {
  const nav = useNavigate()
  const role = useRole()
  const [data, setData] = useState(null)
  const [now, setNow] = useState(Date.now())
  const [busy, setBusy] = useState('')
  const [msg, setMsg] = useState('')
  const [walk, setWalk] = useState(false)
  const [showDone, setShowDone] = useState(false)
  const [pending, setPending] = useState({}) // appointment id -> tests still without a report
  const day = todayYmd()

  const load = useCallback(async () => {
    const [appts, settings, qd] = await Promise.all([db.listAppointments({ from: day, to: day }), db.getSettings(), db.queueDay(day)])
    setData({ appts, settings: mergeSettingsSafe(settings), qd })
    setNow(Date.now())
    db.pendingReports(appts.filter((a) => ['pending', 'confirmed', 'serving'].includes(a.status))).then(setPending).catch(() => {})
  }, [day])
  useEffect(() => {
    load()
    const id = setInterval(() => { if (document.visibilityState !== 'hidden') load() }, 10000)
    const clock = setInterval(() => setNow(Date.now()), 20000)
    return () => { clearInterval(id); clearInterval(clock) }
  }, [load])

  const board = useMemo(() => {
    if (!data) return null
    const rows = orderRows(data.appts.filter((a) => a.status !== 'cancelled' && a.name !== RESERVED_NAME))
    return withEta({
      day, slot: data.settings.slotMinutes, busy_until: data.qd?.busy_until || null,
      items: rows.map((a) => ({ ...a, time: a.appt_time, state: queueState(a.status), dur: a.duration_min })),
    }, now)
  }, [data, now, day])

  const act = async (key, fn, done) => {
    setBusy(key)
    try { const r = await fn(); if (done) setMsg(typeof done === 'function' ? done(r) : done); await load() }
    catch (ex) { setMsg(`হয়নি: ${ex.message}`) }
    finally { setBusy('') }
  }
  const next = (absent) => act(absent ? 'absent' : 'next', () => db.queueNext(absent),
    (r) => (r ? `সিরিয়াল ${label(r.serial)} · ${r.name}-কে ডাকা হয়েছে` : 'লাইনে আর কেউ অপেক্ষায় নেই'))
  const openRx = async (a) => { const { pid } = await linkPatient(a); nav(role === 'doctor' ? `/admin/rx/new?patient=${pid}` : `/admin/patients/${pid}`) }

  // Hold the next free slot(s) today so nobody books into time the doctor needs.
  const blockNext = (count) => act(`block${count}`, async () => {
    const booked = await db.getBookedSlots(day)
    const free = slotsForDate(day, data.settings).flatMap((s) => s.slots).filter((x) => !booked.includes(x)).slice(0, count)
    if (!free.length) return []
    await db.reserveSlots(day, free)
    return free
  }, (free) => (free.length ? `আটকানো হলো: ${free.map(t).join(', ')}` : 'আজ আর খালি স্লট নেই'))

  if (!board) return <Spinner label="লোড হচ্ছে…" />
  const serving = board.serving
  const waiting = board.items.filter((i) => i.state === 'waiting')
  const finished = board.items.filter((i) => i.state === 'done' || i.state === 'absent')
  const busyUntil = data.qd?.busy_until && Date.parse(data.qd.busy_until) > now ? data.qd.busy_until : null
  const tvUrl = `${window.location.origin}/tv`

  return (
    <div className="line">
      <div className="appt-head">
        <h1 className="admin-h1">আজকের লাইন</h1>
        <div className="row-gap">
          <a className="btn btn-outline btn-sm" href="/tv" target="_blank" rel="noreferrer"><Icon name="tv" size={16} /> TV স্ক্রিন খুলুন</a>
          <button className="btn btn-ghost btn-sm" onClick={() => { navigator.clipboard?.writeText(tvUrl); setMsg('TV-র লিংক কপি হয়েছে') }}>লিংক কপি</button>
        </div>
      </div>

      <section className={`line-now ${serving ? '' : 'idle'}`}>
        <div className="line-now-who">
          <small>এখন চেম্বারে</small>
          {serving ? (
            <>
              <b className="line-serial"><Serial s={serving.serial} /></b>
              <div>
                <b className="line-name">{serving.name}</b>
                <span className="muted sm">{serving.phone !== '—' ? serving.phone : 'নম্বর নেই'} · {serving.called_at ? `${t(new Date(Date.parse(serving.called_at) + 6 * 3600e3).toISOString().slice(11, 16))}-এ ঢুকেছেন · ${bn(since(serving.called_at, now))} মিনিট` : 'চলছে'}</span>
                {serving.dur && <span className="pill">লম্বা চিকিৎসা · {bn(serving.dur)} মিনিট</span>}
              </div>
            </>
          ) : <b className="line-name">কাউকে ডাকা হয়নি</b>}
        </div>
        <div className="line-main-btns">
          <button className="btn btn-primary line-next" disabled={!!busy || !waiting.length} onClick={() => next(false)}>
            <Icon name="next" size={22} /> {busy === 'next' ? '…' : waiting.length ? `পরের রোগী ডাকুন (${label(waiting[0].serial)})` : 'অপেক্ষায় কেউ নেই'}
          </button>
          <div className="row-gap">
            {serving && <button className="btn btn-outline btn-sm" disabled={!!busy} onClick={() => act('recall', db.queueRecall, 'TV-তে আবার ডাকা হলো')}><Icon name="redo" size={16} /> আবার ডাকুন</button>}
            {serving && <button className="btn btn-ghost btn-sm" disabled={!!busy || !waiting.length} onClick={() => next(true)}>আসেননি, পরের জনকে ডাকুন</button>}
            {serving && <button className="btn btn-ghost btn-sm" onClick={() => openRx(serving)}><Icon name="rx" size={16} /> Rx</button>}
          </div>
        </div>
      </section>

      <section className="panel line-time">
        <div>
          <b>ডাক্তারের আরো সময় লাগবে?</b>
          <p className="muted sm">চাপলে পরের সবার আনুমানিক সময় পিছিয়ে যায়, রোগীরা ফোনে আর TV-তে জানতে পারেন।</p>
        </div>
        <div className="row-gap">
          {[15, 30, 60, 90].map((m) => (
            <button key={m} className="btn btn-outline btn-sm" disabled={!!busy} onClick={() => act(`more${m}`, () => db.queueMoreTime(m), `আরো ${bn(m)} মিনিট ধরা হলো`)}>+{bn(m)} মিনিট</button>
          ))}
          {busyUntil && <span className="pill pill-warn">{t(new Date(Date.parse(busyUntil) + 6 * 3600e3).toISOString().slice(11, 16))} পর্যন্ত ব্যস্ত <button className="x" aria-label="বাতিল" onClick={() => act('more0', () => db.queueMoreTime(0), 'বাতিল করা হলো')}>×</button></span>}
        </div>
        <div className="line-block">
          <span className="muted sm">লম্বা কাজ? আজকের পরের খালি স্লট অনলাইন বুকিং থেকে আটকে রাখুন:</span>
          <button className="btn btn-ghost btn-sm" disabled={!!busy} onClick={() => blockNext(1)}><Icon name="lock" size={15} /> পরের ১টা</button>
          <button className="btn btn-ghost btn-sm" disabled={!!busy} onClick={() => blockNext(2)}><Icon name="lock" size={15} /> পরের ২টা</button>
        </div>
      </section>

      <div className="stat-row line-stats">
        <div className="stat"><small>অপেক্ষায়</small><b>{bn(waiting.length)}</b></div>
        <div className="stat"><small>আজ একেকজনে গড়ে</small><b>{bn(board.avg)} মি.</b></div>
        <div className={`stat ${board.delay >= 15 ? 'stat-warn' : ''}`}><small>দেরি</small><b>{board.delay ? `${bn(board.delay)} মি.` : 'নেই'}</b></div>
        <div className="stat"><small>হয়ে গেছে</small><b>{bn(finished.filter((i) => i.state === 'done').length)}</b></div>
      </div>

      <section className="panel">
        <div className="panel-head">
          <h3>অপেক্ষার লাইন</h3>
          <button className="btn btn-primary btn-sm" onClick={() => setWalk(!walk)}><Icon name="plus" size={16} /> সরাসরি আসা রোগী</button>
        </div>
        {walk && <WalkIn onDone={(r) => { setWalk(false); setMsg(`লাইনে যোগ হলো: সিরিয়াল ${label(r.serial)}`); load() }} onClose={() => setWalk(false)} />}
        {!waiting.length && <p className="muted">লাইনে কেউ অপেক্ষায় নেই।</p>}
        <ol className="line-list">
          {waiting.map((a, i) => (
            <li key={a.id} className={i === 0 ? 'first' : ''}>
              <b className="l-serial"><Serial s={a.serial} /></b>
              <span className="l-who"><b>{a.name}</b>
                <small>{a.walk_in ? 'সরাসরি এসেছেন' : `বুকিং ${t(a.time)}`}{a.dur ? ` · ${bn(a.dur)} মিনিটের চিকিৎসা` : ''}{a.note && !['reserved', 'সরাসরি এসেছেন'].includes(a.note) ? ` · ${a.note}` : ''}</small>
                {pending[a.id]?.length > 0 && <small className="l-pending">রিপোর্ট আনতে বলুন: {pending[a.id].join(', ')}</small>}</span>
              <span className="l-eta">{board.inUse ? <>আনুমানিক<b>{t(a.etaTime)}</b></> : <b>{t(a.time)}</b>}{a.late >= 15 && <em>{bn(a.late)} মি. দেরি</em>}</span>
              <span className="l-act">
                {a.phone && a.phone !== '—' && <a className="icon-btn" href={`tel:${a.phone}`} title="ফোন করুন" aria-label={`${a.name}-কে ফোন করুন`}><Icon name="phone" size={17} /></a>}
                <button className="icon-btn" title="উপরে" aria-label="এক ধাপ উপরে" disabled={i === 0 || !!busy} onClick={() => act('mv', () => db.queueMove(a.id, -1))}><Icon name="up" size={17} /></button>
                <button className="icon-btn" title="নিচে" aria-label="এক ধাপ নিচে" disabled={i === waiting.length - 1 || !!busy} onClick={() => act('mv', () => db.queueMove(a.id, 1))}><Icon name="down" size={17} /></button>
                <button className="btn btn-call btn-sm" disabled={!!busy} onClick={() => act('call', () => db.callPatient(a.id), `সিরিয়াল ${label(a.serial)}-কে ডাকা হলো`)}><Icon name="bell" size={15} /> এখনই ডাকুন</button>
              </span>
            </li>
          ))}
        </ol>
      </section>

      {finished.length > 0 && (
        <section className="panel">
          <button className="link-btn" onClick={() => setShowDone(!showDone)}>{showDone ? '▾' : '▸'} আজ হয়ে গেছে / আসেননি ({bn(finished.length)})</button>
          {showDone && (
            <ol className="line-list done">
              {finished.map((a) => (
                <li key={a.id}>
                  <b className="l-serial"><Serial s={a.serial} /></b>
                  <span className="l-who"><b>{a.name}</b><small>{a.state === 'absent' ? 'আসেননি' : `${a.called_at && a.done_at ? bn(since(a.called_at, Date.parse(a.done_at))) + ' মিনিট লেগেছে' : 'হয়ে গেছে'}`}</small></span>
                  <span className="l-act">
                    {a.state === 'absent' && <button className="btn btn-outline btn-sm" onClick={() => act('call', () => db.callPatient(a.id), `সিরিয়াল ${label(a.serial)}-কে আবার ডাকা হলো`)}>এসেছেন, ডাকুন</button>}
                    <button className="btn btn-ghost btn-sm" onClick={() => openRx(a)}>Rx</button>
                  </span>
                </li>
              ))}
            </ol>
          )}
        </section>
      )}
      <p className="muted sm">TV স্ক্রিন: ওয়েটিং রুমের স্মার্ট TV, ট্যাব বা ফোনের ব্রাউজারে <b>{tvUrl}</b> খুলে রাখুন। লগইন লাগে না, শুধু নাম আর সিরিয়াল দেখায়।</p>
      <Toast msg={msg} onDone={() => setMsg('')} />
    </div>
  )
}

function WalkIn({ onDone, onClose }) {
  const [f, setF] = useState({ name: '', phone: '', note: '' })
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e) => {
    e.preventDefault(); setErr(''); setBusy(true)
    try { onDone(await db.addWalkIn(f)) }
    catch (ex) { setErr(ex.message === 'INVALID_NAME' ? 'নাম লিখুন।' : ex.message === 'INVALID_PHONE' ? 'মোবাইল নম্বর ঠিক নেই (না থাকলে খালি রাখুন)।' : ex.message) }
    finally { setBusy(false) }
  }
  return (
    <form className="walkin form-grid" onSubmit={submit}>
      <label>রোগীর নাম *<input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoFocus /></label>
      <label>মোবাইল (ঐচ্ছিক)<input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} inputMode="tel" placeholder="01XXXXXXXXX" /></label>
      <label className="full-col">নোট (ঐচ্ছিক)<input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder="যেমন: দাঁতে ব্যথা, জরুরি" /></label>
      {err && <div className="err full-col">{err}</div>}
      <div className="full-col row-gap">
        <button className="btn btn-primary" disabled={busy}>{busy ? '…' : 'লাইনে যোগ করুন'}</button>
        <button type="button" className="btn btn-ghost" onClick={onClose}>বাতিল</button>
        <span className="muted sm">এখনকার সময় ধরে লাইনে বসবে; দরকার হলে ↑ ↓ দিয়ে সরান।</span>
      </div>
    </form>
  )
}
