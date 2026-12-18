import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useLang, toBnDigits } from '../lib/i18n'
import { db } from '../lib/db'
import { CLINIC, SERVICES } from '../lib/clinic'
import { bookableDates, fmtDate, fmtTime, icsFile, parseYmd, phoneValid, slotsForDate } from '../lib/slots'
import { sendBookingEmail, sendBookingSms, waLink } from '../lib/notify'
import { downloadBlob } from '../lib/pdf'
import { Spinner } from '../components/ui'
import { Icon, Sparkle, ToothMascot } from '../components/Illustrations'

const fromBnNum = (x) => String(x || '').replace(/[০-৯]/g, (d) => '০১২৩৪৫৬৭৮৯'.indexOf(d))

// Draws the booking details onto a picture the patient can keep (for patients without email).
async function saveBookingImage(a, lang, minutes, svc) {
  try { await document.fonts.ready } catch { /* fonts optional */ }
  const W = 900, H = 640, c = document.createElement('canvas')
  c.width = W; c.height = H
  const g = c.getContext('2d')
  const F = (w, px) => `${w} ${px}px Poppins, "Noto Serif Bengali", sans-serif`
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H)
  g.fillStyle = '#1565d8'; g.fillRect(0, 0, W, 110)
  g.fillStyle = '#ffffff'; g.font = F(600, 38); g.fillText(CLINIC.name, 48, 68)
  g.font = F(400, 18); g.fillText(lang === 'bn' ? 'অ্যাপয়েন্টমেন্ট কনফার্মেশন' : 'Appointment confirmation', 48, 96)
  g.fillStyle = '#eef4ff'; g.beginPath(); g.roundRect(48, 140, W - 96, 120, 18); g.fill()
  g.fillStyle = '#51607a'; g.font = F(400, 20); g.fillText(lang === 'bn' ? 'বুকিং নম্বর' : 'Booking number', 76, 182)
  g.fillStyle = '#0b1b3a'; g.font = F(700, 52); g.fillText(a.code, 76, 238)
  const rows = [
    [lang === 'bn' ? 'নাম' : 'Name', `${a.name} (${lang === 'bn' ? toBnDigits(a.age) + ' বছর' : a.age + ' yrs'})`],
    [lang === 'bn' ? 'মোবাইল' : 'Mobile', a.phone],
    [lang === 'bn' ? 'তারিখ' : 'Date', fmtDate(a.date, lang)],
    [lang === 'bn' ? 'সময়' : 'Time', `${fmtTime(a.time, lang)} (${minutes} min)`],
  ]
  if (svc) rows.push([lang === 'bn' ? 'সেবা' : 'Service', svc])
  rows.forEach(([k, v], i) => {
    const y = 316 + i * 46
    g.fillStyle = '#51607a'; g.font = F(400, 22); g.fillText(k, 48, y)
    g.fillStyle = '#0b1b3a'; g.font = F(600, 24); g.fillText(String(v), 210, y)
  })
  g.fillStyle = '#51607a'; g.font = F(400, 18)
  g.fillText(`${CLINIC.address}`.slice(0, 80), 48, H - 56)
  g.fillText(CLINIC.phones.join(', '), 48, H - 28)
  c.toBlob((b) => b && downloadBlob(b, `${a.code}.png`), 'image/png')
}

export default function Book() {
  const { t, lang } = useLang()
  const [params] = useSearchParams()
  const [settings, setSettings] = useState(null)
  const [date, setDate] = useState('')
  const [booked, setBooked] = useState([])
  const [time, setTime] = useState('')
  const [form, setForm] = useState({ name: '', phone: '', age: '', address: '', email: '', service: params.get('service') || '', note: '' })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [done, setDone] = useState(null)

  useEffect(() => {
    db.getSettings().then((s) => {
      setSettings(s)
      const first = bookableDates(s).find((d) => !d.closed && slotsForDate(d.date, s).some((x) => x.slots.length))
      if (first) setDate(first.date)
    })
  }, [])

  const refresh = useCallback(() => { if (date) db.getBookedSlots(date).then(setBooked).catch(() => {}) }, [date])
  useEffect(() => {
    setBooked([]); refresh()
    const id = setInterval(refresh, 15000)
    window.addEventListener('focus', refresh)
    return () => { clearInterval(id); window.removeEventListener('focus', refresh) }
  }, [refresh])
  useEffect(() => { if (time && booked.includes(time)) setTime('') }, [booked, time])

  const dates = useMemo(() => (settings ? bookableDates(settings) : []), [settings])
  const sessions = useMemo(() => (settings && date ? slotsForDate(date, settings) : []), [settings, date])
  const L = (s) => (lang === 'bn' ? toBnDigits(s) : s)

  const submit = async (e) => {
    e.preventDefault()
    setErr('')
    if (!time) return setErr(t('f_select_slot'))
    if (form.name.trim().length < 2) return setErr(lang === 'bn' ? 'রোগীর নাম লিখুন।' : 'Please enter the patient name.')
    if (!phoneValid(form.phone)) return setErr(lang === 'bn' ? 'সঠিক মোবাইল নম্বর দিন (যেমন 01712345678)।' : 'Enter a valid Bangladeshi mobile number (e.g. 01712345678).')
    const age = Number(fromBnNum(form.age))
    if (!form.age || !Number.isInteger(age) || age < 0 || age > 120) return setErr(t('err_INVALID_AGE'))
    if (form.address.trim().length < 3) return setErr(t('err_INVALID_ADDRESS'))
    if (form.email && !/^\S+@\S+\.\S+$/.test(form.email)) return setErr(lang === 'bn' ? 'ইমেইল ঠিক নেই।' : 'Email looks invalid.')
    setBusy(true)
    try {
      const res = await db.bookAppointment({ ...form, email: form.email.trim(), age, date, time })
      const appt = { ...form, email: form.email.trim(), age, ...res, date, time }
      const sent = { email: false, sms: false }
      await Promise.allSettled([
        sendBookingEmail(appt).then((v) => { sent.email = v }),
        sendBookingSms(res.code).then((v) => { sent.sms = v }),
      ])
      setDone({ ...appt, sent })
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (ex) {
      if (ex.message === 'SLOT_TAKEN') { setErr(t('taken')); setTime(''); refresh() }
      else setErr(t(`err_${ex.message}`) !== `err_${ex.message}` ? t(`err_${ex.message}`) : ex.message)
    } finally { setBusy(false) }
  }

  if (done) return <Success a={done} onNew={() => { setDone(null); setTime(''); refresh() }} minutes={settings.slotMinutes} wa={settings.clinicWhatsapp} />

  return (
    <div className="page">
      <div className="page-hero">
        <div className="wrap">
          <span className="kicker"><Sparkle size={14} color="#ff4fa3" /> {CLINIC.name}</span>
          <h1>{t('book_title')}</h1>
          <p className="muted">{t('book_sub')}</p>
        </div>
      </div>
      <div className="wrap section-sm">
        {!settings ? <Spinner label={t('loading')} /> : (
          <form className="book-grid" onSubmit={submit} noValidate>
            <div className="book-card">
              <h3><span className="step">1</span> {t('book_step1')}</h3>
              {settings.notice && <div className="notice">{settings.notice}</div>}
              <div className="date-strip">
                {dates.map((d) => {
                  const dt = parseYmd(d.date)
                  const full = !d.closed && slotsForDate(d.date, settings).every((s) => s.slots.length === 0)
                  return (
                    <button type="button" key={d.date} disabled={d.closed || full}
                      className={`date-chip ${date === d.date ? 'on' : ''}`}
                      onClick={() => { setDate(d.date); setTime('') }}>
                      <small>{dt.toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-GB', { weekday: 'short' })}</small>
                      <b>{L(dt.getDate())}</b>
                      <small>{d.closed ? t('closed_day') : dt.toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-GB', { month: 'short' })}</small>
                    </button>
                  )
                })}
              </div>

              <h3><span className="step">2</span> {t('book_step2')} {date && <span className="muted sm">— {fmtDate(date, lang)}</span>}</h3>
              {sessions.every((s) => s.slots.length === 0) && <p className="muted">{t('no_slots')}</p>}
              {sessions.map((s) => s.slots.length > 0 && (
                <div key={s.key} className="session">
                  <div className="session-label">{t(s.key)}</div>
                  <div className="slot-grid">
                    {s.slots.map((sl) => {
                      const taken = booked.includes(sl)
                      return (
                        <button type="button" key={sl} disabled={taken}
                          className={`slot ${time === sl ? 'on' : ''} ${taken ? 'taken' : ''}`}
                          onClick={() => { setTime(sl); if (window.innerWidth < 900) setTimeout(() => document.querySelector('.book-form')?.scrollIntoView({ behavior: 'smooth' }), 80) }}>
                          {fmtTime(sl, lang).replace(/^(সকাল|দুপুর|বিকাল|সন্ধ্যা|রাত) /, '')}
                          {taken && <small>{t('booked')}</small>}
                        </button>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>

            <div className="book-card book-form">
              <h3><span className="step">3</span> {t('book_step3')}</h3>
              <div className={`picked ${time ? 'ok' : ''}`}>
                <Icon name="cal" />
                {time ? <span><b>{fmtDate(date, lang)}</b> · {fmtTime(time, lang)}</span> : <span>{t('f_select_slot')}</span>}
              </div>
              <label>{t('f_name')} *<input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required autoComplete="name" /></label>
              <label>{t('f_phone')} *<input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required inputMode="tel" placeholder="01XXXXXXXXX" autoComplete="tel" /></label>
              <label>{t('f_age')} *<input value={form.age} onChange={(e) => setForm({ ...form, age: e.target.value.replace(/[^0-9০-৯]/g, '').slice(0, 3) })} required inputMode="numeric" placeholder={lang === 'bn' ? 'যেমন ৩৫' : 'e.g. 35'} /></label>
              <label>{t('f_address')} *<input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} required autoComplete="street-address" placeholder={lang === 'bn' ? 'এলাকা, থানা, জেলা' : 'Area, thana, district'} /></label>
              <label>{t('f_email')}<input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} autoComplete="email" />
                <small className="field-hint">{t('f_email_hint')}</small></label>
              <label>{t('f_service')}
                <select value={form.service} onChange={(e) => setForm({ ...form, service: e.target.value })}>
                  <option value="">—</option>
                  {SERVICES.map((s) => <option key={s.key} value={s.key}>{t(`svc_${s.key}`)}</option>)}
                </select>
              </label>
              <label>{t('f_note')}<textarea rows={3} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></label>
              {err && <div className="err">{err}</div>}
              <button className="btn btn-primary btn-lg full" disabled={busy}>{busy ? '…' : t('f_submit')}</button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}

function Success({ a, onNew, minutes, wa }) {
  const { t, lang } = useLang()
  const svc = a.service ? t(`svc_${a.service}`) : ''
  const msg = `${CLINIC.name}\nAppointment: ${a.code}\nName: ${a.name}\nDate: ${fmtDate(a.date, 'en')}\nTime: ${fmtTime(a.time, 'en')}${svc ? `\nService: ${svc}` : ''}`
  const ics = () => downloadBlob(
    new Blob([icsFile({ title: `${CLINIC.name} – ${a.code}`, date: a.date, time: a.time, minutes, location: CLINIC.address, description: `Appointment ${a.code}` })], { type: 'text/calendar' }),
    `${a.code}.ics`,
  )
  return (
    <div className="page">
      <div className="wrap section success">
        <div className="success-card">
          <div className="confetti" aria-hidden="true">{Array.from({ length: 18 }).map((_, i) => <span key={i} style={{ '--i': i }} />)}</div>
          <ToothMascot size={120} prop="star" />
          <h1>{t('ok_title')}</h1>
          <div className="code-box"><small>{t('ok_code')}</small><b>{a.code}</b></div>
          <div className="success-rows">
            <div><Icon name="user" size={18} /> {a.name} · {lang === 'bn' ? `${toBnDigits(a.age)} বছর` : `${a.age} yrs`} · {a.phone}</div>
            <div><Icon name="cal" size={18} /> {fmtDate(a.date, lang)}</div>
            <div><Icon name="clock" size={18} /> {fmtTime(a.time, lang)} ({minutes} min)</div>
            {svc && <div><Icon name="checkup" size={18} /> {svc}</div>}
          </div>
          {a.sent.email
            ? <div className="sent"><span>✓ {t('ok_email_sent')}{a.email ? ` (${a.email})` : ''}</span></div>
            : <div className="shot-note" role="status"><Icon name="info" size={18} /> {t(a.email ? 'ok_email_failed' : 'ok_no_email')}</div>}
          {a.sent.sms && <div className="sent"><span>✓ {t('ok_sms_sent')}</span></div>}
          <p className="muted">{t('ok_note')}</p>
          <div className="success-btns">
            <a className="btn btn-wa" href={waLink('+' + (wa || '8801927873271'), msg)} target="_blank" rel="noreferrer"><Icon name="wa" size={18} /> {t('ok_wa')}</a>
            <button className="btn btn-primary" onClick={() => saveBookingImage(a, lang, minutes, svc)}><Icon name="download" size={18} /> {t('ok_save_img')}</button>
            <button className="btn btn-glass" onClick={ics}><Icon name="cal" size={18} /> {t('ok_cal')}</button>
            <button className="btn btn-outline" onClick={onNew}>{t('ok_new')}</button>
          </div>
        </div>
      </div>
    </div>
  )
}
