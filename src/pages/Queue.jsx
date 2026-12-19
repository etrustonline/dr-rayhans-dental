import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useLang, toBnDigits } from '../lib/i18n'
import { db } from '../lib/db'
import { CLINIC } from '../lib/clinic'
import { fmtDate, fmtTime, normalizePhone, todayYmd } from '../lib/slots'
import { withEta } from '../lib/queue'
import { Spinner } from '../components/ui'
import { Icon, Sparkle } from '../components/Illustrations'
import { ReminderCard } from './Book'
import { myBookings } from '../lib/myBookings'

const PHONE_KEY = 'drd_my_phone'
const local = (p) => String(p || '').replace(/^\+?880/, '0')
const savedPhone = () => {
  try { return local(localStorage.getItem(PHONE_KEY) || JSON.parse(localStorage.getItem('drd_last_booking') || 'null')?.phone || '') } catch { return '' }
}

// Live board data, refreshed every few seconds and whenever the tab comes back.
function useBoard(every = 15000) {
  const [board, setBoard] = useState(null)
  const [err, setErr] = useState(false)
  const [tick, setTick] = useState(0)
  const load = useCallback(() => db.queueBoard().then((b) => { setBoard(b); setErr(false) }).catch(() => setErr(true)), [])
  useEffect(() => {
    load()
    const id = setInterval(() => { if (document.visibilityState !== 'hidden') load() }, every)
    const clock = setInterval(() => setTick((t) => t + 1), 30000)
    window.addEventListener('focus', load)
    return () => { clearInterval(id); clearInterval(clock); window.removeEventListener('focus', load) }
  }, [load, every])
  const live = useMemo(() => (board ? withEta(board) : null), [board, tick]) // eslint-disable-line react-hooks/exhaustive-deps
  return { board: live, err, reload: load }
}

// Today's serial list (resets every day): serial, name, last 3 digits of the mobile, booked and
// estimated time. Never age, address or the full number.
export default function Queue() {
  const { lang } = useLang()
  const bn = lang === 'bn'
  const N = (x) => (bn ? toBnDigits(x) : String(x))
  const T = (hhmm) => fmtTime(hhmm, lang)
  const { board, err } = useBoard()
  const [phone, setPhone] = useState(savedPhone)
  const [mine, setMine] = useState(null)
  const [findErr, setFindErr] = useState('')
  const [busy, setBusy] = useState(false)

  const find = useCallback(async (e, quiet = false) => {
    e?.preventDefault(); if (!quiet) { setFindErr(''); setBusy(true) }
    try {
      const r = await db.mySerial(phone)
      setMine(r)
      try { localStorage.setItem(PHONE_KEY, normalizePhone(phone)) } catch { /* private mode */ }
    } catch (ex) {
      if (quiet) return
      setMine(null)
      setFindErr(ex.message === 'INVALID_PHONE' ? (bn ? 'সঠিক মোবাইল নম্বর দিন (যেমন 01712345678)।' : 'Enter a valid mobile number (e.g. 01712345678).') : ex.message)
    } finally { if (!quiet) setBusy(false) }
  }, [phone, bn])
  // A number saved from an earlier visit shows the patient's own serial straight away.
  useEffect(() => { if (savedPhone()) find(null, true) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // Keep "my serial" fresh along with the list.
  useEffect(() => { if (mine) find(null, true) }, [board?.now]) // eslint-disable-line react-hooks/exhaustive-deps
  const forget = () => { try { localStorage.removeItem(PHONE_KEY) } catch { /* ignore */ } setPhone(''); setMine(null) }

  const items = board?.items || []
  const serving = board?.serving
  const waiting = items.filter((r) => r.state === 'waiting').length
  const today = todayYmd()
  const mineToday = new Set((mine || []).filter((m) => m.date === today).map((m) => String(m.serial)))
  const rowOf = (serial) => items.find((r) => String(r.serial) === String(serial))
  const label = (s) => (String(s).startsWith('W') ? (bn ? `সরাসরি-${N(String(s).slice(1))}` : `Walk-in ${String(s).slice(1)}`) : N(s))
  const stateLabel = { serving: bn ? 'চেম্বারে' : 'Inside', done: bn ? 'হয়ে গেছে' : 'Done', absent: bn ? 'আসেননি' : 'Absent', waiting: bn ? 'অপেক্ষায়' : 'Waiting' }

  return (
    <div className="page">
      <div className="page-hero">
        <div className="wrap">
          <span className="kicker"><Sparkle size={14} color="#ff4fa3" /> {CLINIC.name}</span>
          <h1>{bn ? 'আজকের সিরিয়াল' : "Today's queue"}</h1>
          <p className="muted">{fmtDate(today, lang)} · {bn ? 'তালিকা প্রতিদিন নতুন করে শুরু হয় এবং নিজে থেকেই আপডেট হয়।' : 'The list starts fresh every day and updates by itself.'}</p>
        </div>
      </div>
      <div className="wrap section-sm queue-wrap">
        <div className="queue-now">
          <div>
            <small>{bn ? 'এখন চেম্বারে' : 'Now in the chamber'}</small>
            <b>{serving ? `${bn ? 'সিরিয়াল' : 'Serial'} ${label(serving.serial)} · ${serving.name}` : (bn ? 'এখনো কাউকে ডাকা হয়নি' : 'Nobody called in yet')}</b>
          </div>
          <div className="queue-wait"><b>{N(waiting)}</b><small>{bn ? 'জন অপেক্ষায়' : 'waiting'}</small></div>
        </div>
        {board && board.delay >= 10 && (
          <div className="queue-delay" role="status"><Icon name="hourglass" size={18} />
            {bn ? `ডাক্তার এখন প্রায় ${N(board.delay)} মিনিট দেরিতে চলছেন। নিচের আনুমানিক সময় দেখে আসুন, আগে এসে বসে থাকার দরকার নেই।`
              : `The doctor is running about ${board.delay} minutes late. Please come by the estimated time below.`}
          </div>
        )}

        <form className="queue-find" onSubmit={find}>
          <label>{bn ? 'আমার সিরিয়াল দেখুন' : 'Find my serial'}
            <div className="queue-find-row">
              <input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" placeholder="01XXXXXXXXX" autoComplete="tel" />
              <button className="btn btn-primary" disabled={busy}>{busy ? '…' : (bn ? 'দেখুন' : 'Find')}</button>
            </div>
          </label>
          {findErr && <div className="err">{findErr}</div>}
          {mine && mine.length === 0 && <p className="muted sm">{bn ? 'এই নম্বরে আজ বা সামনে কোনো বুকিং নেই।' : 'No upcoming booking for this number.'} <Link to="/book">{bn ? 'সিরিয়াল নিন' : 'Book now'}</Link></p>}
          {mine && mine.map((m) => {
            const r = m.date === today ? rowOf(m.serial) : null
            // Booking numbers are not looked up by mobile number; reminders and changes work for
            // bookings made on this device (the number is remembered here) or with the booking slip.
            const own = myBookings().find((x) => x.date === m.date && x.time === m.time)
            const est = r?.etaTime && r.late >= 5 ? r.etaTime : null
            return (
              <div key={`${m.date}-${m.time}`} className="my-serial">
                <div className="my-serial-top">
                  <div><small>{bn ? 'সিরিয়াল' : 'Serial'}</small><b>{label(m.serial)}</b></div>
                  <div>
                    {own && <b>{own.code}</b>}
                    <span>{fmtDate(m.date, lang)} · {T(m.time)}</span>
                    {est && <span className="my-eta">{bn ? `আনুমানিক সময়: ${T(est)}` : `Estimated time: ${T(est)}`}</span>}
                    <span className="my-ahead">{m.state === 'serving' ? (bn ? 'এখন আপনার পালা, চেম্বারে আসুন।' : "It's your turn now.")
                      : m.ahead === 0 ? (bn ? 'আপনার আগে কেউ নেই।' : 'Nobody is ahead of you.')
                      : (bn ? `আপনার আগে আর ${N(m.ahead)} জন` : `${m.ahead} ahead of you`)}</span>
                  </div>
                </div>
                {m.state !== 'serving' && own && <ReminderCard a={{ code: own.code, phone }} />}
                {m.state !== 'serving' && <Link className="sm" to={own ? `/my-booking?code=${own.code}` : '/my-booking'}>{bn ? 'সময় বদলান বা বাতিল করুন →' : 'Change or cancel →'}</Link>}
              </div>
            )
          })}
          {mine && <button type="button" className="link-btn sm" onClick={forget}>{bn ? 'এই ফোনে নম্বর মনে রাখবেন না' : 'Forget my number on this phone'}</button>}
        </form>

        {err && <div className="err">{bn ? 'তালিকা আনা যায়নি। একটু পরে আবার চেষ্টা করুন।' : 'Could not load the list. Please try again.'}</div>}
        {!board ? (!err && <Spinner label={bn ? 'লোড হচ্ছে…' : 'Loading…'} />) : items.length === 0 ? (
          <p className="muted queue-empty">{bn ? 'আজ এখনো কোনো সিরিয়াল নেই।' : 'No bookings yet today.'} <Link to="/book">{bn ? 'সিরিয়াল নিন' : 'Book now'}</Link></p>
        ) : (
          <ol className="queue-list" aria-label={bn ? 'আজকের সিরিয়াল' : "Today's queue"}>
            {items.map((r) => {
              const me = mineToday.has(String(r.serial))
              return (
                <li key={r.serial} className={`q-${r.state} ${me ? 'q-mine' : ''}`}>
                  <span className="q-no">{label(r.serial)}</span>
                  <span className="q-name">{r.name}{me && <em>{bn ? ' (আপনি)' : ' (you)'}</em>}
                    <small>{r.walk_in ? (bn ? 'সরাসরি এসেছেন' : 'Walk-in') : r.phone_end ? `${bn ? 'মোবাইল' : 'Mobile'} ••• ${N(r.phone_end)}` : (bn ? 'ফোনে বুকিং' : 'Phone booking')}</small></span>
                  <span className="q-time">{T(r.time)}
                    {r.state === 'waiting' && r.late >= 5 && <small className="q-eta">{bn ? 'আনুমানিক ' : 'est. '}{T(r.etaTime)}</small>}</span>
                  <span className={`q-state s-${r.state}`}>{r.state === 'serving' && <Icon name="bell" size={14} />} {stateLabel[r.state]}</span>
                </li>
              )
            })}
          </ol>
        )}
        <p className="muted sm queue-foot">{bn ? 'ক্লিনিকের ওয়েটিং রুমের TV-তেও এই তালিকা দেখা যায়।' : 'This list is also shown on the waiting-room TV.'} <Link to="/tv">{bn ? 'TV স্ক্রিন খুলুন' : 'Open TV screen'}</Link></p>
      </div>
    </div>
  )
}
