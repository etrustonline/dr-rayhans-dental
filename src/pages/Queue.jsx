import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useLang, toBnDigits } from '../lib/i18n'
import { db } from '../lib/db'
import { CLINIC } from '../lib/clinic'
import { fmtDate, fmtTime, todayYmd } from '../lib/slots'
import { Spinner } from '../components/ui'
import { Icon, Sparkle } from '../components/Illustrations'
import { ReminderCard } from './Book'

// Today's serial list (resets every day). Shows serial, name, last 3 digits of the mobile and time only.
export default function Queue() {
  const { lang } = useLang()
  const bn = lang === 'bn'
  const N = (x) => (bn ? toBnDigits(x) : String(x))
  const [rows, setRows] = useState(null)
  const [err, setErr] = useState('')
  const [phone, setPhone] = useState(() => { try { return JSON.parse(localStorage.getItem('drd_last_booking') || 'null')?.phone || '' } catch { return '' } })
  const [mine, setMine] = useState(null)
  const [findErr, setFindErr] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(() => db.todayQueue().then((r) => { setRows(r); setErr('') }).catch(() => setErr(bn ? 'তালিকা আনা যায়নি। একটু পরে আবার চেষ্টা করুন।' : 'Could not load the list. Please try again.')), [bn])
  useEffect(() => {
    load()
    const id = setInterval(load, 20000)
    window.addEventListener('focus', load)
    return () => { clearInterval(id); window.removeEventListener('focus', load) }
  }, [load])

  const find = async (e) => {
    e?.preventDefault(); setFindErr(''); setBusy(true)
    try { setMine(await db.mySerial(phone)) }
    catch (ex) { setMine(null); setFindErr(ex.message === 'INVALID_PHONE' ? (bn ? 'সঠিক মোবাইল নম্বর দিন (যেমন 01712345678)।' : 'Enter a valid mobile number (e.g. 01712345678).') : ex.message) }
    finally { setBusy(false) }
  }
  // Keep "my serial" fresh along with the list.
  useEffect(() => { if (mine) db.mySerial(phone).then(setMine).catch(() => {}) }, [rows]) // eslint-disable-line react-hooks/exhaustive-deps

  const serving = rows?.find((r) => r.state === 'serving')
  const waiting = rows?.filter((r) => r.state === 'waiting').length || 0
  const myEnds = new Set((mine || []).filter((m) => m.date === todayYmd()).map((m) => m.serial))
  const stateLabel = { serving: bn ? 'চলছে' : 'Now', done: bn ? 'হয়ে গেছে' : 'Done', absent: bn ? 'আসেননি' : 'Absent', waiting: bn ? 'অপেক্ষায়' : 'Waiting' }

  return (
    <div className="page">
      <div className="page-hero">
        <div className="wrap">
          <span className="kicker"><Sparkle size={14} color="#ff4fa3" /> {CLINIC.name}</span>
          <h1>{bn ? 'আজকের সিরিয়াল' : "Today's queue"}</h1>
          <p className="muted">{fmtDate(todayYmd(), lang)} · {bn ? 'তালিকা প্রতিদিন নতুন করে শুরু হয় এবং নিজে থেকেই আপডেট হয়।' : 'The list starts fresh every day and updates by itself.'}</p>
        </div>
      </div>
      <div className="wrap section-sm queue-wrap">
        <div className="queue-now">
          <div>
            <small>{bn ? 'এখন চলছে' : 'Now in the chamber'}</small>
            <b>{serving ? `${bn ? 'সিরিয়াল' : 'Serial'} ${N(serving.serial)} · ${serving.name}` : (bn ? 'এখনো শুরু হয়নি' : 'Not started yet')}</b>
          </div>
          <div className="queue-wait"><b>{N(waiting)}</b><small>{bn ? 'জন অপেক্ষায়' : 'waiting'}</small></div>
        </div>

        <form className="queue-find" onSubmit={find}>
          <label>{bn ? 'আমার সিরিয়াল দেখুন' : 'Find my serial'}
            <div className="queue-find-row">
              <input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" placeholder="01XXXXXXXXX" autoComplete="tel" />
              <button className="btn btn-primary" disabled={busy}>{busy ? '…' : (bn ? 'দেখুন' : 'Find')}</button>
            </div>
          </label>
          {findErr && <div className="err">{findErr}</div>}
          {mine && mine.length === 0 && <p className="muted sm">{bn ? 'এই নম্বরে আজ বা সামনে কোনো বুকিং নেই।' : 'No upcoming booking for this number.'} <Link to="/book">{bn ? 'সিরিয়াল নিন' : 'Book now'}</Link></p>}
          {mine && mine.map((m) => (
            <div key={m.code} className="my-serial">
              <div className="my-serial-top">
                <div><small>{bn ? 'সিরিয়াল' : 'Serial'}</small><b>{N(m.serial)}</b></div>
                <div>
                  <b>{m.code}</b>
                  <span>{fmtDate(m.date, lang)} · {fmtTime(m.time, lang)}</span>
                  <span className="my-ahead">{m.state === 'serving' ? (bn ? 'এখন আপনার পালা, চেম্বারে আসুন।' : "It's your turn now.")
                    : m.ahead === 0 ? (bn ? 'আপনার আগে কেউ নেই।' : 'Nobody is ahead of you.')
                    : (bn ? `আপনার আগে আর ${N(m.ahead)} জন` : `${m.ahead} ahead of you`)}</span>
                </div>
              </div>
              <ReminderCard a={{ code: m.code, phone }} />
            </div>
          ))}
        </form>

        {err && <div className="err">{err}</div>}
        {!rows ? <Spinner label={bn ? 'লোড হচ্ছে…' : 'Loading…'} /> : rows.length === 0 ? (
          <p className="muted queue-empty">{bn ? 'আজ এখনো কোনো সিরিয়াল নেই।' : 'No bookings yet today.'} <Link to="/book">{bn ? 'সিরিয়াল নিন' : 'Book now'}</Link></p>
        ) : (
          <ol className="queue-list" aria-label={bn ? 'আজকের সিরিয়াল' : "Today's queue"}>
            {rows.map((r) => (
              <li key={r.serial} className={`q-${r.state} ${myEnds.has(r.serial) ? 'q-mine' : ''}`}>
                <span className="q-no">{N(r.serial)}</span>
                <span className="q-name">{r.name}{myEnds.has(r.serial) && <em>{bn ? ' (আপনি)' : ' (you)'}</em>}
                  <small>{r.phone_end ? `${bn ? 'মোবাইল' : 'Mobile'} ••• ${N(r.phone_end)}` : (bn ? 'ফোনে বুকিং' : 'Phone booking')}</small></span>
                <span className="q-time">{fmtTime(r.time, lang)}</span>
                <span className={`q-state s-${r.state}`}>{r.state === 'serving' && <Icon name="bell" size={14} />} {stateLabel[r.state]}</span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  )
}
