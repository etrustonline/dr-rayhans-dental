import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useRole } from './role'
import { db, RESERVED_NAME } from '../../lib/db'
import { CLINIC, SERVICE_LABELS } from '../../lib/clinic'
import { fmtDate, fmtTime, mergeSettingsSafe, parseYmd, slotsForDate, todayYmd, ymd } from '../../lib/slots'
import { waLink } from '../../lib/notify'
import { Icon } from '../../components/Illustrations'
import { Spinner, Toast } from '../../components/ui'

const STATUSES = ['pending', 'confirmed', 'serving', 'completed', 'no-show', 'cancelled']
const STATUS_BN = { pending: 'নতুন', confirmed: 'কনফার্মড', serving: 'চেম্বারে (চলছে)', completed: 'হয়ে গেছে', 'no-show': 'আসেননি', cancelled: 'বাতিল' }

// Find or create the patient record for a booking (matched by mobile number).
export async function linkPatient(a) {
  if (a.patient_id) return { pid: a.patient_id, msg: '' }
  const phone = a.phone && a.phone !== '—' ? a.phone : ''
  const existing = phone ? await db.findPatientByPhone(phone) : null
  const p = existing || await db.savePatient({ name: a.name, phone, email: a.email || '', age: a.age ?? null, sex: '', address: a.address || '', blood_group: '', medical_history: '', notes: '' })
  await db.updateAppointment(a.id, { patient_id: p.id })
  return { pid: p.id, msg: existing ? `Linked to ${existing.code}` : `New patient ${p.code} created` }
}

export default function Appointments() {
  const role = useRole()
  const nav = useNavigate()
  const [range, setRange] = useState('upcoming')
  const [day, setDay] = useState(todayYmd())
  const [rows, setRows] = useState(null)
  const [msg, setMsg] = useState('')
  const [reserve, setReserve] = useState(false)

  const load = useCallback(() => {
    const today = todayYmd()
    const week = new Date(parseYmd(today)); week.setDate(week.getDate() + 6)
    const opts = range === 'day' ? { from: day, to: day }
      : range === 'week' ? { from: today, to: ymd(week) }
      : range === 'past' ? { to: today }
      : { from: today }
    setRows(null)
    db.listAppointments(opts).then((r) => setRows(range === 'past' ? r.reverse() : r))
  }, [range, day])
  useEffect(() => { load() }, [load])

  const callIn = async (a) => {
    await db.callPatient(a.id)
    setRows((rs) => rs.map((x) => (x.id === a.id ? { ...x, status: 'serving' } : x.appt_date === a.appt_date && x.status === 'serving' ? { ...x, status: 'completed' } : x)))
  }
  const setStatus = async (a, status) => {
    await db.updateAppointment(a.id, { status })
    setRows((rs) => rs.map((x) => (x.id === a.id ? { ...x, status } : x)))
  }

  const remove = async (a) => {
    if (!window.confirm(`${a.code} · ${a.name} (${fmtDate(a.appt_date)} ${fmtTime(a.appt_time)}) পুরোপুরি মুছে ফেলবেন? এটা ফেরানো যাবে না। শুধু বাতিল করতে চাইলে স্ট্যাটাস "বাতিল" করুন।`)) return
    try { await db.deleteAppointment(a.id); setRows((rs) => rs.filter((x) => x.id !== a.id)); setMsg(`${a.code} মুছে ফেলা হয়েছে`) } catch (e) { setMsg(`হয়নি: ${e.message}`) }
  }
  const trash = (a) => role === 'doctor' && <button className="icon-btn" title="মুছে ফেলুন" aria-label={`${a.code} মুছে ফেলুন`} onClick={() => remove(a)}><Icon name="trash" size={16} /></button>

  const openPatient = async (a, thenRx) => {
    const { pid, msg: note } = await linkPatient(a)
    if (note) setMsg(note)
    nav(thenRx && role === 'doctor' ? `/admin/rx/new?patient=${pid}` : `/admin/patients/${pid}`)
  }

  const reminder = (a) => `আসসালামু আলাইকুম ${a.name},\n${CLINIC.name}-এ আপনার অ্যাপয়েন্টমেন্ট (${a.code}) ${fmtDate(a.appt_date, 'bn')}, ${fmtTime(a.appt_time, 'bn')}।\nঅনুগ্রহ করে ১০ মিনিট আগে আসুন।\n${CLINIC.phones[0]}`

  let lastDate = ''
  return (
    <div>
      <div className="appt-head">
        <h1 className="admin-h1">Appointments</h1>
        <button className="btn btn-primary btn-sm" onClick={() => setReserve(!reserve)}><Icon name="plus" size={16} /> স্লট আটকান / ফোনে বুকিং</button>
      </div>
      <Link to="/admin/line" className="line-promo"><Icon name="next" size={18} /> <span><b>আজকের লাইন চালান</b> · "পরের রোগী ডাকুন" বাটন, সরাসরি আসা রোগী, দেরি, TV স্ক্রিন</span> <Icon name="arrow" size={16} /></Link>
      {reserve && <ReservePanel onDone={(text) => { setMsg(text); load() }} onClose={() => setReserve(false)} />}
      <div className="toolbar">
        {[['upcoming', 'Upcoming'], ['week', 'Next 7 days'], ['day', 'Pick a day'], ['past', 'Past']].map(([k, l]) => (
          <button key={k} className={`pill-btn ${range === k ? 'on' : ''}`} onClick={() => setRange(k)}>{l}</button>
        ))}
        {range === 'day' && <input type="date" value={day} onChange={(e) => setDay(e.target.value)} />}
        <button className="btn btn-ghost btn-sm" onClick={load}>Refresh</button>
      </div>
      {!rows ? <Spinner label="Loading…" /> : rows.length === 0 ? <p className="muted panel">No appointments.</p> : (
        <div className="appt-list">
          {rows.map((a) => {
            const head = a.appt_date !== lastDate ? (lastDate = a.appt_date) : null
            return (
              <div key={a.id}>
                {head && <div className="day-head">{fmtDate(a.appt_date, 'en', { weekday: 'long', day: 'numeric', month: 'long' })}</div>}
                <div className={`appt-row st-${a.status}`}>
                  <div className="appt-time">{fmtTime(a.appt_time)}<small>{a.code}</small></div>
                  <div className="appt-who">
                    <b>{a.name}{isReserved(a) && <span className="pill pill-warn appt-res">সংরক্ষিত</span>}</b>
                    <small>{a.age != null && `${a.age} বছর · `}<a href={`tel:${a.phone}`}>{a.phone}</a>{a.email ? ` · ${a.email}` : ''}</small>
                    {a.address && <small className="muted">{a.address}</small>}
                    {(a.service || a.note) && <small className="muted">{[SERVICE_LABELS[a.service] || a.service, a.note].filter(Boolean).join(' — ')}</small>}
                  </div>
                  <select className={`status s-${a.status}`} value={a.status} onChange={(e) => setStatus(a, e.target.value)}>
                    {STATUSES.map((s) => <option key={s} value={s}>{STATUS_BN[s]}</option>)}
                  </select>
                  {isReserved(a) ? (
                  <div className="appt-actions">
                    {a.status !== 'cancelled' && <button className="btn btn-ghost btn-sm" onClick={() => setStatus(a, 'cancelled')}>স্লট ছেড়ে দিন</button>}
                    {trash(a)}
                  </div>
                  ) : (
                  <div className="appt-actions">
                    {a.appt_date === todayYmd() && ['pending', 'confirmed'].includes(a.status) && (
                      <button className="btn btn-call btn-sm" title="এই রোগীকে চেম্বারে ডাকুন; আগের জন 'হয়ে গেছে' হবে" onClick={() => callIn(a)}><Icon name="bell" size={15} /> ডাকুন</button>
                    )}
                    <a className="icon-btn wa" title="WhatsApp reminder" href={waLink(a.phone, reminder(a))} target="_blank" rel="noreferrer"><Icon name="wa" size={18} /></a>
                    <button className="icon-btn" title="Open patient" onClick={() => openPatient(a, false)}><Icon name="user" size={18} /></button>
                    <button className="btn btn-primary btn-sm" onClick={() => openPatient(a, true)}><Icon name="rx" size={16} /> Rx</button>
                    {trash(a)}
                  </div>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
      <Toast msg={msg} onDone={() => setMsg('')} />
    </div>
  )
}

const isReserved = (a) => a.name === RESERVED_NAME && a.phone === '—'
const BN = '০১২৩৪৫৬৭৮৯'
const toBn = (x) => String(x).replace(/\d/g, (d) => BN[d])

// Doctor or reception keep times for phone bookings, or simply block them from online booking.
function ReservePanel({ onDone, onClose }) {
  const [date, setDate] = useState(todayYmd())
  const [settings, setSettings] = useState(null)
  const [booked, setBooked] = useState([])
  const [pick, setPick] = useState([])
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  useEffect(() => { db.getSettings().then((x) => setSettings(mergeSettingsSafe(x))) }, [])
  useEffect(() => { setPick([]); db.getBookedSlots(date).then(setBooked).catch(() => setBooked([])) }, [date])
  if (!settings) return <div className="panel"><Spinner label="…" /></div>
  const groups = slotsForDate(date, settings)
  const free = groups.flatMap((g) => g.slots).filter((t) => !booked.includes(t))
  const toggle = (t) => setPick(pick.includes(t) ? pick.filter((x) => x !== t) : [...pick, t])
  const submit = async () => {
    if (!pick.length) return setErr('অন্তত একটি সময় বেছে নিন।')
    if (phone && !/^(\+?88)?01[3-9]\d{8}$/.test(phone.replace(/[\s-]/g, ''))) return setErr('মোবাইল নম্বর ঠিক নেই (01XXXXXXXXX)।')
    setBusy(true); setErr('')
    try {
      const { done, taken } = await db.reserveSlots(date, [...pick].sort(), { name, phone, note })
      onDone(`${toBn(done.length)}টি স্লট ${name.trim() ? 'বুক' : 'সংরক্ষিত'} হয়েছে${taken.length ? ` · ${toBn(taken.length)}টি আগেই বুকড ছিল` : ''}`)
      setPick([]); setName(''); setPhone(''); setNote('')
      setBooked(await db.getBookedSlots(date))
    } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }
  return (
    <div className="panel reserve-panel">
      <div className="panel-head"><h3>স্লট আটকান বা ফোনে বুকিং</h3><button className="icon-btn" onClick={onClose} aria-label="বন্ধ করুন"><Icon name="x" /></button></div>
      <p className="muted sm">বেছে নেওয়া সময়গুলো অনলাইনে আর কেউ বুক করতে পারবে না। রোগীর নাম দিলে সেটা ফোনে বুকিং হিসেবে থাকবে; নাম না দিলে শুধু "সংরক্ষিত" থাকবে। পরে "স্লট ছেড়ে দিন" চাপলে আবার খুলে যাবে।</p>
      <div className="reserve-top">
        <label>তারিখ<input type="date" value={date} min={todayYmd()} onChange={(e) => setDate(e.target.value)} /></label>
        <button type="button" className="btn btn-ghost btn-sm" disabled={!free.length} onClick={() => setPick(pick.length === free.length ? [] : free)}>{pick.length === free.length && free.length ? 'সব বাদ দিন' : `সব খালি স্লট (${toBn(free.length)})`}</button>
      </div>
      {!groups.length ? <p className="err">এই দিন চেম্বার বন্ধ।</p> : groups.map((g) => (
        <div key={g.key} className="reserve-group">
          <span className="meds-label">{g.key === 'morning' ? 'সকাল' : 'বিকাল / সন্ধ্যা'}</span>
          <div className="reserve-slots">
            {g.slots.map((t) => {
              const taken = booked.includes(t)
              return <button key={t} type="button" disabled={taken} aria-pressed={pick.includes(t)} className={`reserve-slot ${pick.includes(t) ? 'on' : ''}`} onClick={() => toggle(t)}>{fmtTime(t, 'bn')}{taken && <small>বুকড</small>}</button>
            })}
            {!g.slots.length && <small className="muted">সময় শেষ</small>}
          </div>
        </div>
      ))}
      <div className="form-grid reserve-form">
        <label>রোগীর নাম (ঐচ্ছিক)<input value={name} onChange={(e) => setName(e.target.value)} placeholder="ফোনে বুকিং হলে" /></label>
        <label>মোবাইল (ঐচ্ছিক)<input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="01XXXXXXXXX" inputMode="tel" /></label>
        <label className="span2">নোট (ঐচ্ছিক)<input value={note} onChange={(e) => setNote(e.target.value)} placeholder="যেমন: সার্জারি, মিটিং" /></label>
      </div>
      {err && <div className="err">{err}</div>}
      <button className="btn btn-primary" disabled={busy || !pick.length} onClick={submit}>{busy ? '…' : `${toBn(pick.length)}টি স্লট ${name.trim() ? 'বুক করুন' : 'আটকান'}`}</button>
    </div>
  )
}
