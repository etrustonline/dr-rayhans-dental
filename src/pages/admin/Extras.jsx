import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { db } from '../../lib/db'
import { patientLink } from '../../lib/config'
import { fmtDate } from '../../lib/slots'
import { waLink } from '../../lib/notify'
import { CLINIC } from '../../lib/clinic'
import { Icon } from '../../components/Illustrations'
import { Spinner, Toast } from '../../components/ui'
import { ReportGrid, testsOf } from '../Portal'

const BN = '০১২৩৪৫৬৭৮৯'
const bn = (x) => String(x).replace(/\d/g, (d) => BN[d])

/* ------------------------------------------------------------------ */
/* Test reports on the patient page (staff)                             */
/* ------------------------------------------------------------------ */
// Staff open the patient (QR scan, mobile number or ID search), then take a photo of the
// report with the phone camera, or pick a PDF. It is saved straight to this patient.
export function PatientReports({ patient, prescriptions = [], role }) {
  const [list, setList] = useState(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [test, setTest] = useState('')
  const input = useRef(null)
  const load = useCallback(() => db.listReports(patient.id).then(setList).catch(() => setList([])), [patient.id])
  useEffect(() => { load().then(() => db.markReportsSeen(patient.id).catch(() => {})) }, [load, patient.id])
  const latest = prescriptions[0]
  const asked = latest ? testsOf(latest) : []

  const upload = async (files) => {
    if (!files?.length) return
    setBusy(true)
    try {
      for (const file of files) await db.uploadReport({ patientId: patient.id, file, testName: test.trim(), prescriptionId: latest?.id || null })
      setMsg('রিপোর্ট সেভ হয়েছে'); setTest(''); load()
    } catch (ex) {
      setMsg(ex.message === 'TOO_BIG' ? 'ফাইল ১০ MB-এর বেশি' : ex.message === 'BAD_TYPE' ? 'শুধু ছবি বা PDF' : `হয়নি: ${ex.message}`)
    } finally { setBusy(false); if (input.current) input.current.value = '' }
  }
  const remove = async (r) => {
    if (!window.confirm('এই রিপোর্ট মুছে ফেলবেন?')) return
    try { await db.deleteReport(r); load() } catch (ex) { setMsg(`হয়নি: ${ex.message}`) }
  }

  return (
    <section className="panel reports-panel">
      <div className="panel-head"><h3>টেস্ট রিপোর্ট {list && `(${bn(list.length)})`}</h3></div>
      <div className="report-add">
        <label>কোন পরীক্ষা
          <input value={test} onChange={(e) => setTest(e.target.value)} list="asked-tests" placeholder="যেমন: OPG X-ray" maxLength={120} />
          <datalist id="asked-tests">{asked.map((x) => <option key={x} value={x} />)}</datalist>
        </label>
        <input ref={input} type="file" accept="image/*,application/pdf" capture="environment" hidden onChange={(e) => upload([...e.target.files])} />
        <button className="btn btn-primary btn-sm" disabled={busy} onClick={() => input.current?.click()}><Icon name="upload" size={16} /> {busy ? 'সেভ হচ্ছে…' : 'ছবি তুলুন / ফাইল দিন'}</button>
      </div>
      {asked.length > 0 && <p className="muted sm">শেষ প্রেসক্রিপশনে দেওয়া পরীক্ষা: {asked.join(', ')}</p>}
      {!list ? <Spinner /> : list.length === 0 ? <p className="muted">এখনো কোনো রিপোর্ট নেই।</p> : <ReportGrid reports={list} lang="bn" onDelete={role === 'doctor' ? remove : undefined} />}
      <Toast msg={msg} onDone={() => setMsg('')} />
    </section>
  )
}

// The patient's private QR link: show, print on the card, or replace if the card is lost.
export function PatientQr({ patient, onChange }) {
  const [msg, setMsg] = useState('')
  const renew = async () => {
    if (!window.confirm('পুরোনো QR আর কাজ করবে না (কার্ড হারালে এটা করুন)। নতুন QR বানাবেন?')) return
    const token = await db.patientNewQr(patient.id)
    onChange?.({ ...patient, qr_token: token }); setMsg('নতুন QR তৈরি হয়েছে। নতুন কার্ড প্রিন্ট বা WhatsApp করুন।')
  }
  const text = `${patient.name} · ${patient.code}\n${CLINIC.name}: আপনার প্রেসক্রিপশন ও টেস্ট রিপোর্ট\n${patientLink(patient)}\n(খুলতে মোবাইল নম্বরের শেষ ৪ অঙ্ক লাগবে)`
  return (
    <div className="qr-panel">
      <div className="qr-row">
        <div>
          <p className="muted sm">এই QR-এ রোগীর নিজের পাতা খোলে: সব প্রেসক্রিপশন আর রিপোর্ট। খুলতে মোবাইলের শেষ ৪ অঙ্ক লাগে। প্রতিটা প্রেসক্রিপশনেও এই QR ছাপা হয়।</p>
          <div className="row-gap">
            {patient.phone && <a className="btn btn-sm btn-wa" href={waLink(patient.phone, text)} target="_blank" rel="noreferrer"><Icon name="wa" size={15} /> WhatsApp</a>}
            <button className="btn btn-ghost btn-sm" onClick={() => { navigator.clipboard?.writeText(patientLink(patient)); setMsg('লিংক কপি হয়েছে') }}>লিংক কপি</button>
            <button className="btn btn-ghost btn-sm" onClick={renew}>কার্ড হারিয়েছে? নতুন QR</button>
          </div>
        </div>
      </div>
      <Toast msg={msg} onDone={() => setMsg('')} />
    </div>
  )
}

// Dashboard: reports patients sent that nobody has opened yet.
export function NewReportsPanel() {
  const [rows, setRows] = useState([])
  useEffect(() => { db.unseenReports().then(setRows).catch(() => {}) }, [])
  if (!rows.length) return null
  return (
    <section className="panel new-reports">
      <div className="panel-head"><h3>নতুন রিপোর্ট এসেছে ({bn(rows.length)})</h3></div>
      <ul className="plain-list">
        {rows.map((r) => (
          <li key={r.id}><Link to={`/admin/patients/${r.patient?.id}`}><b>{r.patient?.name}</b> · {r.test_name || 'রিপোর্ট'}</Link> <small className="muted">{r.patient?.code} · {fmtDate(String(r.created_at).slice(0, 10), 'bn')}</small></li>
        ))}
      </ul>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Follow-ups                                                           */
/* ------------------------------------------------------------------ */
const OUTCOMES = { booked: 'বুকিং দিয়েছেন', will_come: 'আসবেন বলেছেন', no_answer: 'ফোন ধরেননি', not_coming: 'আসবেন না', other: 'অন্য' }

export function Followups() {
  const [days, setDays] = useState(3)
  const [rows, setRows] = useState(null)
  const [msg, setMsg] = useState('')
  const [open, setOpen] = useState(null)
  const load = useCallback(() => db.followups(days).then(setRows).catch((e) => { setRows([]); setMsg(e.message) }), [days])
  useEffect(() => { load() }, [load])
  const save = async (r, outcome, note) => {
    try { await db.logFollowupCall({ patient_id: r.patient_id, prescription_id: r.prescription_id, outcome, note }); setOpen(null); setMsg('লিখে রাখা হলো'); load() }
    catch (ex) { setMsg(`হয়নি: ${ex.message}`) }
  }
  const missed = (rows || []).filter((r) => r.days_late > 0)
  const soon = (rows || []).filter((r) => r.days_late <= 0)
  const Row = ({ r }) => (
    <li className={r.days_late > 0 ? 'late' : ''}>
      <span className="fu-who"><Link to={`/admin/patients/${r.patient_id}`}><b>{r.name}</b></Link><small>{r.code} · {r.rx_code}</small></span>
      <span className="fu-when"><b>{fmtDate(r.next_visit, 'bn')}</b><small>{r.days_late > 0 ? `${bn(r.days_late)} দিন পার হয়েছে` : r.days_late === 0 ? 'আজ' : `${bn(-r.days_late)} দিন বাকি`}</small></span>
      <span className="fu-last">{r.last_call ? <><b>{OUTCOMES[r.last_call.outcome]}</b><small>{fmtDate(String(r.last_call.at).slice(0, 10), 'bn')}{r.last_call.note ? ` · ${r.last_call.note}` : ''}</small></> : <small className="muted">এখনো ফোন করা হয়নি</small>}</span>
      <span className="l-act">
        {r.phone && <a className="icon-btn" href={`tel:${r.phone}`} aria-label={`${r.name}-কে ফোন করুন`} title="ফোন করুন"><Icon name="phone" size={17} /></a>}
        {r.phone && <a className="icon-btn" href={waLink(r.phone, `আসসালামু আলাইকুম ${r.name}, ${CLINIC.name} থেকে বলছি। আপনার পরের ভিজিটের তারিখ ছিল ${fmtDate(r.next_visit, 'bn')}। সিরিয়াল নিতে: ${window.location.origin}/book`)} target="_blank" rel="noreferrer" aria-label="WhatsApp" title="WhatsApp"><Icon name="wa" size={17} /></a>}
        <button className="btn btn-outline btn-sm" onClick={() => setOpen(open === r.patient_id ? null : r.patient_id)}>ফলাফল লিখুন</button>
      </span>
      {open === r.patient_id && <CallForm onSave={(o, n) => save(r, o, n)} />}
    </li>
  )
  return (
    <div>
      <div className="appt-head">
        <h1 className="admin-h1">ফলো-আপ</h1>
        <div className="row-gap">
          {[3, 7, 14].map((d) => <button key={d} className={`chip ${days === d ? 'on' : ''}`} onClick={() => setDays(d)}>সামনে {bn(d)} দিন</button>)}
        </div>
      </div>
      <p className="muted">যাঁদের পরের ভিজিটের তারিখ এসে গেছে বা পার হয়ে গেছে, কিন্তু এখনো বুকিং দেননি। ফোন করে ফলাফল লিখে রাখুন, বুকিং দিলে এখান থেকে নিজে থেকেই সরে যাবেন।</p>
      {!rows ? <Spinner /> : rows.length === 0 ? <div className="panel"><p className="muted">এখন কাউকে ফোন করার দরকার নেই। 🎉</p></div> : (
        <>
          {missed.length > 0 && <section className="panel"><h3>তারিখ পার হয়ে গেছে ({bn(missed.length)})</h3><ul className="fu-list">{missed.map((r) => <Row key={r.patient_id} r={r} />)}</ul></section>}
          {soon.length > 0 && <section className="panel"><h3>আজ ও সামনে ({bn(soon.length)})</h3><ul className="fu-list">{soon.map((r) => <Row key={r.patient_id} r={r} />)}</ul></section>}
        </>
      )}
      <Toast msg={msg} onDone={() => setMsg('')} />
    </div>
  )
}

function CallForm({ onSave }) {
  const [o, setO] = useState('will_come')
  const [n, setN] = useState('')
  return (
    <form className="call-form" onSubmit={(e) => { e.preventDefault(); onSave(o, n.trim()) }}>
      <select value={o} onChange={(e) => setO(e.target.value)} aria-label="ফলাফল">{Object.entries(OUTCOMES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
      <input value={n} onChange={(e) => setN(e.target.value)} placeholder="নোট (ঐচ্ছিক)" maxLength={200} aria-label="নোট" />
      <button className="btn btn-primary btn-sm">সেভ</button>
    </form>
  )
}

/* ------------------------------------------------------------------ */
/* Change log (doctor only)                                             */
/* ------------------------------------------------------------------ */
const TABLES = { patients: 'রোগী', prescriptions: 'প্রেসক্রিপশন', bills: 'বিল', installments: 'কিস্তি', payments: 'জমা', appointments: 'অ্যাপয়েন্টমেন্ট', staff: 'স্টাফ', clinic_settings: 'সেটিংস', test_reports: 'রিপোর্ট', all: 'সব টেস্ট ডেটা' }
const ACTIONS = { insert: 'যোগ করেছেন', update: 'বদলেছেন', delete: 'মুছেছেন', wipe: 'মুছে নতুন করে শুরু করেছেন' }
const FIELD = { status: 'অবস্থা', amount: 'টাকা', discount: 'ছাড়', title: 'বিবরণ', name: 'নাম', phone: 'মোবাইল', appt_date: 'তারিখ', appt_time: 'সময়', advice: 'পরামর্শ', medicines: 'ওষুধ', cc: 'C/C', oe: 'O/E', next_visit: 'পরের ভিজিট', role: 'ভূমিকা', active: 'সক্রিয়', investigations: 'পরীক্ষা', treatment_plan: 'চিকিৎসা পরিকল্পনা', treatment_done: 'যা করা হয়েছে', data: 'সেটিংস' }
const HIDE = new Set(['id', 'created_at', 'created_by', 'updated_at', 'called_at', 'done_at', 'queue_key', 'qr_token', 'seen_at'])
const short = (v) => { const s = typeof v === 'string' ? v : JSON.stringify(v); return s == null ? '—' : s.length > 60 ? `${s.slice(0, 60)}…` : s }

export function AuditLog() {
  const [rows, setRows] = useState(null)
  const [table, setTable] = useState('')
  useEffect(() => { setRows(null); db.listAudit({ table }).then(setRows).catch(() => setRows([])) }, [table])
  const summary = (r) => {
    if (r.action !== 'update') {
      const c = r.changes || {}
      return [c.code, c.name, c.title, c.amount && `৳${c.amount}`, c.appt_date && `${c.appt_date} ${c.appt_time || ''}`, c.test_name].filter(Boolean).join(' · ')
    }
    return Object.entries(r.changes || {}).filter(([k]) => !HIDE.has(k)).map(([k, [a, b]]) => `${FIELD[k] || k}: ${short(a)} → ${short(b)}`).join(' · ') || 'ছোট পরিবর্তন'
  }
  return (
    <div>
      <div className="appt-head">
        <h1 className="admin-h1">পরিবর্তনের খাতা</h1>
        <select value={table} onChange={(e) => setTable(e.target.value)} aria-label="কোন অংশ">
          <option value="">সব</option>{Object.entries(TABLES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
      </div>
      <p className="muted">কে কখন কোন রেকর্ড যোগ করেছেন, বদলেছেন বা মুছেছেন। শুধু ডাক্তার দেখতে পারেন, কেউ বদলাতে পারেন না।</p>
      {!rows ? <Spinner /> : rows.length === 0 ? <p className="muted">এখনো কিছু নেই।</p> : (
        <div className="panel"><ul className="audit-list">
          {rows.map((r) => (
            <li key={r.id}>
              <small className="muted">{new Date(r.at).toLocaleString('bn-BD', { timeZone: 'Asia/Dhaka', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</small>
              <span><b>{r.who || 'সিস্টেম'}</b> {TABLES[r.table_name] || r.table_name} {ACTIONS[r.action] || r.action}</span>
              <small>{summary(r)}</small>
            </li>
          ))}
        </ul></div>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Staff accounts (doctor only)                                         */
/* ------------------------------------------------------------------ */
export function StaffPanel() {
  const [list, setList] = useState(null)
  const [f, setF] = useState({ email: '', name: '', role: 'reception' })
  const [link, setLink] = useState(null)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const load = () => db.staffAdmin('list').then((r) => setList(r.staff)).catch((e) => { setList([]); setMsg(e.message) })
  useEffect(() => { load() }, [])
  const act = async (fn, after) => { setBusy(true); try { const r = await fn(); after?.(r); load() } catch (ex) { setMsg(`হয়নি: ${ex.message}`) } finally { setBusy(false) } }
  const share = (who, url) => setLink({ who, url, text: `${CLINIC.name} ক্লিনিক প্যানেলে আপনার অ্যাকাউন্ট। এই লিংক খুলে নিজের পাসওয়ার্ড দিন (লিংক একবারই কাজ করে):\n${url}` })
  return (
    <div className="full-col staff-panel">
      <b>স্টাফ অ্যাকাউন্ট</b>
      <p className="muted sm">প্রত্যেকে নিজের লগইনে ঢুকবেন, তাহলে কে কী বদলালেন খাতায় থাকে। <b>ডাক্তার</b> সব পারেন। <b>রিসেপশন</b> লাইন, অ্যাপয়েন্টমেন্ট, রোগী, টাকার হিসাব আর রিপোর্ট সামলাতে পারেন; প্রেসক্রিপশন দেখতে পারেন কিন্তু বদলাতে পারেন না। পাসওয়ার্ড কেউ কাউকে বলবেন না: নতুন জনকে লিংক পাঠান, তিনি নিজেই পাসওয়ার্ড দেবেন।</p>
      {!list ? <Spinner /> : (
        <ul className="staff-list">
          {list.map((s) => (
            <li key={s.user_id} className={s.active ? '' : 'off'}>
              <span><b>{s.name || s.email}</b><small>{s.email}{s.last_sign_in_at ? ` · শেষ লগইন ${fmtDate(String(s.last_sign_in_at).slice(0, 10), 'bn')}` : ' · এখনো লগইন করেননি'}</small></span>
              <select value={s.role} disabled={s.me || busy} onChange={(e) => act(() => db.staffAdmin('update', { user_id: s.user_id, role: e.target.value }))} aria-label="ভূমিকা">
                <option value="doctor">ডাক্তার</option><option value="reception">রিসেপশন</option>
              </select>
              {!s.me && <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => act(() => db.staffAdmin('link', { user_id: s.user_id }), (r) => share(s.name || s.email, r.link))}>পাসওয়ার্ড লিংক</button>}
              {!s.me && <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => act(() => db.staffAdmin('update', { user_id: s.user_id, active: !s.active }))}>{s.active ? 'বন্ধ করুন' : 'আবার চালু'}</button>}
              {s.me && <span className="pill">আপনি</span>}
            </li>
          ))}
        </ul>
      )}
      <form className="staff-add" onSubmit={(e) => { e.preventDefault(); act(() => db.staffAdmin('add', f), (r) => { share(f.name || f.email, r.link); setF({ email: '', name: '', role: 'reception' }) }) }}>
        <input type="email" required placeholder="ইমেইল" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} aria-label="নতুন স্টাফের ইমেইল" />
        <input placeholder="নাম" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} aria-label="নাম" />
        <select value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })} aria-label="ভূমিকা"><option value="reception">রিসেপশন</option><option value="doctor">ডাক্তার</option></select>
        <button className="btn btn-primary btn-sm" disabled={busy}><Icon name="plus" size={15} /> স্টাফ যোগ করুন</button>
      </form>
      {link && (
        <div className="notice ok-notice staff-link">
          <b>{link.who}-কে এই লিংক পাঠান:</b>
          <code>{link.url}</code>
          <div className="row-gap">
            <a className="btn btn-sm btn-wa" href={`https://wa.me/?text=${encodeURIComponent(link.text)}`} target="_blank" rel="noreferrer"><Icon name="wa" size={15} /> WhatsApp</a>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => { navigator.clipboard?.writeText(link.text); setMsg('কপি হয়েছে') }}>কপি</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setLink(null)}>বন্ধ</button>
          </div>
        </div>
      )}
      <Toast msg={msg} onDone={() => setMsg('')} />
    </div>
  )
}

// Doctor only (Settings): start fresh after testing. Staff logins, clinic settings, the medicine
// list and stories stay; everything about patients goes and the ID numbers start again.
export function WipePanel() {
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const ready = typed.trim().toUpperCase() === 'DELETE'
  const wipe = async () => {
    if (!ready || !window.confirm('শেষবার জিজ্ঞেস করছি: সব রোগী, প্রেসক্রিপশন, অ্যাপয়েন্টমেন্ট, বিল, জমা, রিপোর্ট আর পরিবর্তনের খাতা মুছে যাবে। ফেরানো যাবে না। মুছবেন?')) return
    setBusy(true)
    try {
      const files = await db.wipeTestData('DELETE')
      setTyped(''); setMsg(`সব টেস্ট ডেটা মুছে ফেলা হয়েছে${files ? ` (রিপোর্ট ফাইল ${files}টি)` : ''}। নতুন রোগী আবার DRD-1001 থেকে শুরু হবে।`)
    } catch (ex) { setMsg(`হয়নি: ${ex.message}`) } finally { setBusy(false) }
  }
  return (
    <div className="full-col">
      <h3>টেস্ট ডেটা মুছুন</h3>
      <p className="muted sm">পরীক্ষা শেষে আসল কাজ শুরুর আগে এটা ব্যবহার করুন। মুছে যাবে: সব রোগী, কেস, প্রেসক্রিপশন, অ্যাপয়েন্টমেন্ট, সিরিয়াল, বিল, কিস্তি, জমা, টেস্ট রিপোর্ট, ফলো-আপ নোট আর পরিবর্তনের খাতা। থাকবে: স্টাফ লগইন, ক্লিনিকের সেটিংস, ওষুধের তালিকা আর রোগীদের গল্প। একটা একটা করে মুছতে চাইলে রোগী, প্রেসক্রিপশন, বিল বা অ্যাপয়েন্টমেন্টের পাশের <Icon name="trash" size={13} /> বাটন ব্যবহার করুন।</p>
      <div className="row-gap">
        <label className="sr-only" htmlFor="wipe-confirm">নিশ্চিত করতে DELETE লিখুন</label>
        <input id="wipe-confirm" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="DELETE লিখুন" autoComplete="off" autoCapitalize="characters" spellCheck={false} />
        <button type="button" className="btn btn-danger" disabled={!ready || busy} onClick={wipe}><Icon name="trash" size={16} /> {busy ? 'মুছছে…' : 'সব টেস্ট ডেটা মুছুন'}</button>
      </div>
      <Toast msg={msg} onDone={() => setMsg('')} />
    </div>
  )
}
