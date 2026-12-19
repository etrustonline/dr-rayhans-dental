import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useLang, toBnDigits } from '../lib/i18n'
import { db } from '../lib/db'
import { CLINIC } from '../lib/clinic'
import { bookableDates, fmtDate, fmtTime, parseYmd, slotsForDate } from '../lib/slots'
import { slotMin } from '../lib/queue'
import { myBookings, rememberBooking } from '../lib/myBookings'
import { Spinner } from '../components/ui'
import { Icon, Sparkle } from '../components/Illustrations'

// A patient changes the time of, or cancels, their own booking with the booking number +
// mobile number. Freed slots go back to other patients straight away.
export default function MyBooking() {
  const { t, lang } = useLang()
  const bn = lang === 'bn'
  const [params] = useSearchParams()
  const saved = myBookings()
  const first = saved.find((b) => b.code === params.get('code')) || saved[0]
  const [code, setCode] = useState(params.get('code') || first?.code || '')
  const [phone, setPhone] = useState(first?.phone ? String(first.phone).replace(/^\+?880/, '0') : '')
  const [b, setB] = useState(undefined)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [done, setDone] = useState('')
  const [mode, setMode] = useState('')

  const msg = (m) => ({
    NOT_FOUND: bn ? 'এই বুকিং নম্বর আর মোবাইল নম্বরে কোনো বুকিং পাওয়া যায়নি।' : 'No booking found for this booking number and mobile.',
    NOT_CHANGEABLE: bn ? 'এই বুকিং আর বদলানো বা বাতিল করা যাবে না (সময় পার হয়েছে বা আগেই বাতিল)। প্রয়োজনে ক্লিনিকে ফোন করুন।' : 'This booking can no longer be changed (time passed or already cancelled). Please call the clinic.',
    RATE_LIMIT: bn ? 'অনেকবার চেষ্টা হয়েছে। একটু পরে আবার চেষ্টা করুন বা ক্লিনিকে ফোন করুন।' : 'Too many tries. Please try again later or call the clinic.',
  }[m] || (t(`err_${m}`) !== `err_${m}` ? t(`err_${m}`) : (bn ? 'এখন করা যাচ্ছে না। একটু পরে আবার চেষ্টা করুন।' : 'Could not do that right now.')))

  const find = useCallback(async (e) => {
    e?.preventDefault(); setErr(''); setDone(''); setMode(''); setBusy(true)
    try {
      const r = await db.myBooking(code, phone)
      setB(r)
      if (!r) setErr(msg('NOT_FOUND'))
    } catch (ex) { setErr(msg(ex.message)) } finally { setBusy(false) }
  }, [code, phone]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (code && phone) find() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // Re-read the booking after a change, keeping the confirmation message on screen.
  const reload = () => db.myBooking(code, phone).then(setB).catch(() => {})

  const cancel = async () => {
    setBusy(true); setErr('')
    try { await db.cancelBooking(code, phone); setDone(bn ? 'বুকিং বাতিল হয়েছে। সময়টা অন্য রোগীর জন্য খুলে দেওয়া হলো।' : 'Your booking is cancelled.'); setMode(''); await reload() }
    catch (ex) { setErr(msg(ex.message)) } finally { setBusy(false) }
  }

  return (
    <div className="page">
      <div className="page-hero">
        <div className="wrap">
          <span className="kicker"><Sparkle size={14} color="#ff4fa3" /> {CLINIC.name}</span>
          <h1>{bn ? 'আমার বুকিং' : 'My booking'}</h1>
          <p className="muted">{bn ? 'বুকিং নম্বর আর মোবাইল নম্বর দিয়ে সময় বদলান বা বাতিল করুন। আসতে না পারলে বাতিল করে দিন, তাহলে সময়টা অন্য রোগী পাবেন।' : 'Change the time or cancel with your booking number and mobile. If you cannot come, please cancel so someone else can use the time.'}</p>
        </div>
      </div>
      <div className="wrap section-sm mybook">
        {saved.length > 1 && (
          <div className="saved-books">
            <small className="muted">{bn ? 'এই ফোনে করা বুকিং' : 'Booked on this phone'}:</small>
            {saved.map((s) => (
              <button key={s.code} type="button" className={`chip ${s.code === code ? 'on' : ''}`} onClick={() => { setCode(s.code); setPhone(String(s.phone).replace(/^\+?880/, '0')); setB(undefined) }}>
                {s.code} · {fmtDate(s.date, lang)}
              </button>
            ))}
          </div>
        )}
        <form className="portal-form book-card" onSubmit={find}>
          <label>{bn ? 'বুকিং নম্বর' : 'Booking number'}<input value={code} onChange={(e) => setCode(e.target.value)} required placeholder="AP-4001" autoCapitalize="characters" /></label>
          <label>{bn ? 'মোবাইল নম্বর' : 'Mobile number'}<input value={phone} onChange={(e) => setPhone(e.target.value)} required inputMode="tel" placeholder="01XXXXXXXXX" /></label>
          <button className="btn btn-primary" disabled={busy}><Icon name="search" size={18} /> {busy ? '…' : (bn ? 'বুকিং দেখুন' : 'Find booking')}</button>
        </form>
        {err && <div className="err mt" role="alert">{err}</div>}
        {done && <div className="ok-note mt" role="status">✓ {done}</div>}

        {b && (
          <div className="mybook-card">
            <div className="mybook-head">
              <div><small>{bn ? 'বুকিং' : 'Booking'}</small><b>{b.code}</b></div>
              <span className={`pill ${b.status === 'cancelled' ? 'pill-bad' : 'pill-ok'}`}>{{ pending: bn ? 'নিশ্চিত' : 'Booked', confirmed: bn ? 'নিশ্চিত' : 'Confirmed', cancelled: bn ? 'বাতিল' : 'Cancelled', completed: bn ? 'হয়ে গেছে' : 'Done', serving: bn ? 'চেম্বারে' : 'Inside', 'no-show': bn ? 'আসেননি' : 'Missed' }[b.status] || b.status}</span>
            </div>
            <div className="mybook-when"><Icon name="cal" size={18} /> {fmtDate(b.date, lang)} · {fmtTime(b.time, lang)} · {b.name}</div>
            {b.changeable && !mode && (
              <div className="row-gap">
                <button className="btn btn-primary" onClick={() => setMode('move')}><Icon name="clock" size={18} /> {bn ? 'সময় বদলান' : 'Change time'}</button>
                <button className="btn btn-outline danger" onClick={() => setMode('cancel')}>{bn ? 'বুকিং বাতিল করুন' : 'Cancel booking'}</button>
              </div>
            )}
            {mode === 'cancel' && (
              <div className="confirm-box" role="alertdialog" aria-label={bn ? 'বাতিল নিশ্চিত করুন' : 'Confirm cancel'}>
                <b>{bn ? 'সত্যিই বাতিল করবেন?' : 'Cancel this booking?'}</b>
                <p className="muted sm">{bn ? 'বাতিল করলে এই সময়টা অন্য রোগী নিতে পারবেন। পরে আসতে চাইলে নতুন করে বুক করতে হবে।' : 'The time will go to someone else; you can book again later.'}</p>
                <div className="row-gap">
                  <button className="btn btn-danger" disabled={busy} onClick={cancel}>{busy ? '…' : (bn ? 'হ্যাঁ, বাতিল করুন' : 'Yes, cancel')}</button>
                  <button className="btn btn-ghost" onClick={() => setMode('')}>{bn ? 'না, রাখুন' : 'No, keep it'}</button>
                </div>
              </div>
            )}
            {mode === 'move' && <MovePicker b={b} code={code} phone={phone} onCancel={() => setMode('')} onDone={(r) => {
              rememberBooking({ code: r.code, phone, name: b.name, date: r.date, time: r.time })
              setDone(bn ? `নতুন সময়: ${fmtDate(r.date, lang)} · ${fmtTime(r.time, lang)}। রিমাইন্ডার নতুন সময় ধরে আসবে।` : `New time: ${fmtDate(r.date, lang)} · ${fmtTime(r.time, lang)}.`)
              setMode(''); reload()
            }} msg={msg} />}
            {!b.changeable && b.status !== 'cancelled' && <p className="muted sm">{msg('NOT_CHANGEABLE')}</p>}
          </div>
        )}
        <p className="muted sm center mt"><Link to="/book">{bn ? 'নতুন বুকিং দিন' : 'Make a new booking'}</Link> · <Link to="/queue">{bn ? 'আজকের সিরিয়াল' : "Today's queue"}</Link></p>
      </div>
    </div>
  )
}

function MovePicker({ b, code, phone, onCancel, onDone, msg }) {
  const { lang } = useLang()
  const bn = lang === 'bn'
  const L = (s) => (bn ? toBnDigits(s) : s)
  const [settings, setSettings] = useState(null)
  const [date, setDate] = useState('')
  const [booked, setBooked] = useState([])
  const [time, setTime] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  useEffect(() => { db.getSettings().then((s) => { setSettings(s); setDate(bookableDates(s).find((d) => !d.closed)?.date || '') }) }, [])
  useEffect(() => { if (date) db.getBookedSlots(date).then(setBooked).catch(() => setBooked([])); setTime('') }, [date])
  const dates = useMemo(() => (settings ? bookableDates(settings) : []), [settings])
  const sessions = useMemo(() => (settings && date ? slotsForDate(date, settings) : []), [settings, date])
  const slotLen = settings?.slotMinutes || 30
  const dur = Math.max(slotLen, Number(settings?.serviceMinutes?.[b.service]) || slotLen)
  // The booking's own current time counts as free for itself.
  const mine = useMemo(() => {
    if (date !== b.date) return []
    const out = []; for (let m = 0; m < dur; m += slotLen) { const x = slotMin(b.time) + m; out.push(`${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`) }
    return out
  }, [date, b.date, b.time, dur, slotLen])
  const taken = (x) => booked.includes(x) && !mine.includes(x)
  const fits = (sl) => {
    const s = sessions.find((x) => x.slots.includes(sl)); if (!s) return false
    const i = s.slots.indexOf(sl)
    for (let k = 0; k < Math.ceil(dur / slotLen); k++) { const x = s.slots[i + k]; if (!x || taken(x) || slotMin(x) !== slotMin(sl) + k * slotLen) return false }
    return true
  }
  const save = async () => {
    setBusy(true); setErr('')
    try { onDone(await db.rescheduleBooking(code, phone, date, time)) }
    catch (ex) { setErr(msg(ex.message)); db.getBookedSlots(date).then(setBooked) } finally { setBusy(false) }
  }
  if (!settings) return <Spinner />
  return (
    <div className="move-picker">
      <b>{bn ? 'নতুন তারিখ' : 'New date'}</b>
      <div className="date-strip">
        {dates.map((d) => {
          const dt = parseYmd(d.date)
          return (
            <button key={d.date} type="button" disabled={d.closed} className={`date-chip ${date === d.date ? 'on' : ''}`} onClick={() => setDate(d.date)}>
              <small>{dt.toLocaleDateString(bn ? 'bn-BD' : 'en-GB', { weekday: 'short' })}</small><b>{L(String(dt.getDate()))}</b>
              <small>{d.closed ? (bn ? 'বন্ধ' : 'Closed') : dt.toLocaleDateString(bn ? 'bn-BD' : 'en-GB', { month: 'short' })}</small>
            </button>
          )
        })}
      </div>
      <b>{bn ? 'নতুন সময়' : 'New time'}</b>
      {sessions.map((s) => (
        s.slots.length > 0 && <div key={s.key} className="session">
          <div className="session-label">{lang === 'bn' ? (s.key === 'morning' ? 'সকাল' : 'বিকাল / সন্ধ্যা') : (s.key === 'morning' ? 'Morning' : 'Evening')}</div>
          <div className="slot-grid">
            {s.slots.map((sl) => {
              const isMine = mine[0] === sl
              const off = taken(sl) || !fits(sl) || isMine
              return (
                <button key={sl} type="button" disabled={off} className={`slot ${time === sl ? 'on' : ''} ${off ? 'taken' : ''}`} onClick={() => setTime(sl)}>
                  {fmtTime(sl, lang).replace(/^\S+\s/, '')}{isMine ? <small>{bn ? 'এখনকার' : 'current'}</small> : taken(sl) ? <small>{bn ? 'বুকড' : 'booked'}</small> : null}
                </button>
              )
            })}
          </div>
        </div>
      ))}
      {err && <div className="err">{err}</div>}
      <div className="row-gap">
        <button className="btn btn-primary" disabled={!time || busy} onClick={save}>{busy ? '…' : (bn ? 'এই সময়ে বদলান' : 'Move to this time')}</button>
        <button className="btn btn-ghost" onClick={onCancel}>{bn ? 'থাক' : 'Never mind'}</button>
      </div>
    </div>
  )
}
