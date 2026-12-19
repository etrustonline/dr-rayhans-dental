import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { db } from '../../lib/db'
import { patientLink } from '../../lib/config'
import { fmtDate } from '../../lib/slots'
import { waLink } from '../../lib/notify'
import { CLINIC } from '../../lib/clinic'
import { Icon } from '../../components/Illustrations'
import { Spinner, Toast } from '../../components/ui'
import ReportPicker, { uploadEach } from '../../components/ReportPicker'
import { BanglishLine, TickList } from './RxTools'
import { BAD, MARKS, TESTS, markLabel, rowsOf, testsIn } from '../../lib/tests'
import { pendingTests, testsOf } from '../../lib/reports'

const BN = '০১২৩৪৫৬৭৮৯'
const bn = (x) => String(x).replace(/\d/g, (d) => BN[d])

/* ------------------------------------------------------------------ */
/* Test reports on the patient page (staff)                             */
/* ------------------------------------------------------------------ */
// Staff open the patient (QR scan, mobile number or ID search), then take photos of the reports
// or pick files (several at once). Each one is saved straight to this patient. The doctor marks the
// results with one tap (or asks AI for a draft, if wanted), writes a note if needed and ticks "দেখেছি".
const ERR = { TOO_BIG: 'ফাইল ১০ MB-এর বেশি', BAD_TYPE: 'শুধু ছবি বা PDF', RATE_LIMIT: 'এখন অনেক বেশি হয়ে গেছে, একটু পরে', NOT_CONFIGURED: 'AI চালু নেই (Gemini key লাগবে)' }
const errText = (m) => ERR[m] || m

export function PatientReports({ patient, prescriptions = [], role }) {
  const doctor = role === 'doctor'
  const [list, setList] = useState(null)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState('')
  const [msg, setMsg] = useState('')
  const [test, setTest] = useState('')
  const [reading, setReading] = useState({}) // report id -> true while AI reads it
  const load = useCallback(() => db.listReports(patient.id).then((r) => { setList(r); return r }).catch(() => { setList([]); return [] }), [patient.id])
  useEffect(() => { load().then(() => db.markReportsSeen(patient.id).catch(() => {})) }, [load, patient.id])
  const latest = prescriptions[0]
  const asked = latest ? testsOf(latest) : []
  const pending = latest && list ? pendingTests(latest, list) : []

  const analyze = useCallback(async (r, force = false) => {
    setReading((x) => ({ ...x, [r.id]: true }))
    try { await db.analyzeReport(r.id, force) } catch (ex) { if (force) setMsg(`AI পড়তে পারেনি: ${errText(ex.message)}`) }
    setReading((x) => { const y = { ...x }; delete y[r.id]; return y })
    load()
  }, [load])
  const upload = async (files) => {
    setBusy(true)
    const { done, failed } = await uploadEach(files, (file) => db.uploadReport({ patientId: patient.id, file, testName: test.trim(), prescriptionId: latest?.id || null }),
      (i, n) => setProgress(n > 1 ? `${bn(n)}টার ${bn(i)} নম্বর সেভ হচ্ছে…` : 'সেভ হচ্ছে…'))
    setBusy(false); setProgress('')
    setMsg(failed.length ? `${bn(done.length)}টা সেভ হয়েছে, ${bn(failed.length)}টা হয়নি (${errText(failed[0].error)})` : `${bn(done.length)}টা রিপোর্ট সেভ হয়েছে`)
    if (done.length) setTest('')
    await load()
  }
  const remove = async (r) => {
    if (!window.confirm('এই রিপোর্ট মুছে ফেলবেন?')) return
    try { await db.deleteReport(r); load() } catch (ex) { setMsg(`হয়নি: ${ex.message}`) }
  }
  const review = async (r, done, note, marks) => {
    try { await db.reviewReport(r.id, done, note, marks); setMsg(done ? 'দেখেছেন ✓ সেভ হয়েছে' : 'টিক তুলে নেওয়া হয়েছে'); load() } catch (ex) { setMsg(`হয়নি: ${ex.message}`) }
  }
  const waiting = (list || []).filter((r) => !r.reviewed_at).length

  return (
    <section className="panel reports-panel">
      <div className="panel-head"><h3>টেস্ট রিপোর্ট {list && `(${bn(list.length)})`}</h3>{waiting > 0 && <span className="pill pill-warn">ডাক্তারের দেখা বাকি {bn(waiting)}</span>}</div>
      {pending.length > 0 && (
        <div className="pending-tests">
          <b>রিপোর্ট বাকি:</b>
          {pending.map((t) => <button key={t} type="button" className={`chip ${test === t ? 'on' : ''}`} onClick={() => setTest(t)} title="এই পরীক্ষার রিপোর্ট দিতে চাপুন">{t}</button>)}
          <small className="muted">({latest.code}-এ দেওয়া পরীক্ষা)</small>
        </div>
      )}
      <div className="report-add">
        <label>কোন পরীক্ষা
          <input value={test} onChange={(e) => setTest(e.target.value)} list="asked-tests" placeholder="যেমন: OPG X-ray" maxLength={120} />
          <datalist id="asked-tests">{asked.map((x) => <option key={x} value={x} />)}</datalist>
        </label>
        <ReportPicker onFiles={upload} busy={busy} progress={progress} />
      </div>
      <p className="muted sm">ছবি নিজে থেকেই একটু পরিষ্কার করে সেভ হয়। ল্যাবের PDF থাকলে সেটা দিলে সবচেয়ে ভালো মান থাকে।</p>
      {!list ? <Spinner /> : list.length === 0 ? <p className="muted">এখনো কোনো রিপোর্ট নেই।</p> : (
        <ul className="staff-reports">
          {list.map((r) => <StaffReport key={r.id} r={r} doctor={doctor} reading={!!reading[r.id]} onAnalyze={() => analyze(r, true)} onReview={(done, note, marks) => review(r, done, note, marks)} onDelete={doctor ? () => remove(r) : null} />)}
        </ul>
      )}
      <Toast msg={msg} onDone={() => setMsg('')} />
    </section>
  )
}

const FLAG = { high: ['বেশি', 'bad'], low: ['কম', 'bad'], abnormal: ['দেখার মতো', 'bad'], normal: ['স্বাভাবিক', 'ok'], unknown: ['', ''] }
const KIND = { lab: 'ল্যাব রিপোর্ট', xray: 'এক্স-রে', other: 'অন্য কাগজ', unreadable: 'পড়া যাচ্ছে না' }

// A value's type (কম/স্বাভাবিক/বেশি, নেগেটিভ/পজিটিভ, …) from the test list; unknown names use কম/স্বাভাবিক/বেশি.
const typeOf = (key) => TESTS.find((t) => t.name === key || (t.parts || []).includes(key))?.type || 'range'
const sameMarks = (a = {}, b = {}) => JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort())

// One tap per value: the doctor marks the result without typing and without AI.
function QuickMarks({ testName, marks, onChange }) {
  const [extra, setExtra] = useState([])
  const rows = []
  const seen = new Set()
  const push = (row) => { if (!seen.has(row.key)) { seen.add(row.key); rows.push(row) } }
  testsIn(testName).forEach((t) => rowsOf(t).forEach(push))
  extra.forEach((name) => { const t = TESTS.find((x) => x.name === name); if (t) rowsOf(t).forEach(push) })
  Object.keys(marks).forEach((k) => push({ key: k, type: typeOf(k), label: k }))
  const set = (key, v) => { const next = { ...marks }; if (next[key] === v) delete next[key]; else next[key] = v; onChange(next) }
  return (
    <div className="quick-marks">
      <div className="qm-head"><b>ফলাফল এক চাপে</b> <small>AI লাগবে না। আবার চাপলে উঠে যাবে।</small></div>
      {rows.map((row) => (
        <div key={row.key} className="qm-row">
          <span className="qm-name">{row.label}</span>
          <span className="qm-opts" role="group" aria-label={`${row.label} এর ফলাফল`}>
            {MARKS[row.type].map(([v, l]) => (
              <button key={v} type="button" aria-pressed={marks[row.key] === v} className={marks[row.key] === v ? (BAD.has(v) ? 'on bad' : 'on') : ''} onClick={() => set(row.key, v)}>{l}</button>
            ))}
          </span>
        </div>
      ))}
      <label className="qm-add">অন্য টেস্ট যোগ
        <select value="" onChange={(e) => e.target.value && setExtra((x) => [...x, e.target.value])}>
          <option value="">বেছে নিন…</option>
          {TESTS.filter((t) => !rowsOf(t).every((row) => seen.has(row.key))).map((t) => <option key={t.name} value={t.name}>{t.name}</option>)}
        </select>
      </label>
    </div>
  )
}

function StaffReport({ r, doctor, reading, onAnalyze, onReview, onDelete }) {
  const [note, setNote] = useState(r.doctor_note || '')
  const [marks, setMarks] = useState(r.doctor_marks || {})
  useEffect(() => { setNote(r.doctor_note || '') }, [r.doctor_note])
  useEffect(() => { setMarks(r.doctor_marks || {}) }, [r.doctor_marks])
  const markText = Object.entries(r.doctor_marks || {}).map(([k, v]) => `${k}: ${markLabel(typeOf(k), v)}`).join(' · ')
  const changed = note !== (r.doctor_note || '') || !sameMarks(marks, r.doctor_marks || {})
  const findings = Array.isArray(r.ai_findings) ? r.ai_findings : []
  const flagged = findings.filter((f) => ['high', 'low', 'abnormal'].includes(f.flag))
  // Lines the doctor can tick into the note: the AI summary, then each value or finding that is not normal.
  const aiLines = r.ai_at ? [...new Set([
    ...String(r.ai_summary || '').split('\n').map((x) => x.trim()).filter((x) => x && !/^নিশ্চিত হতে/.test(x)),
    ...flagged.map((f) => `${f.name}${f.value ? ` ${f.value}${f.unit ? ` ${f.unit}` : ''}` : ''}: ${[FLAG[f.flag]?.[0], f.note !== FLAG[f.flag]?.[0] && f.note].filter(Boolean).join(', ')}`),
  ])].filter((l) => !note.includes(l)) : []
  return (
    <li className={`staff-report ${r.reviewed_at ? 'is-reviewed' : ''}`}>
      <a href={r.url || '#'} target="_blank" rel="noreferrer" className="report-thumb" aria-label={`${r.test_name || 'রিপোর্ট'} বড় করে দেখুন`}>
        {r.mime === 'application/pdf' ? <span className="report-pdf">PDF</span> : r.url ? <img src={r.url} alt="" loading="lazy" /> : <span className="report-pdf">?</span>}
      </a>
      <div className="sr-body">
        <div className="sr-head">
          <b>{r.test_name || 'রিপোর্ট'}</b>
          <small className="muted">{fmtDate(String(r.created_at).slice(0, 10), 'bn')} · {r.source === 'patient' ? 'রোগী দিয়েছেন' : 'ক্লিনিক'}</small>
          {r.reviewed_at ? <span className="pill pill-ok">ডাক্তার দেখেছেন ✓ {fmtDate(String(r.reviewed_at).slice(0, 10), 'bn')}</span> : <span className="pill pill-warn">ডাক্তারের দেখা বাকি</span>}
          {onDelete && <button className="icon-btn" aria-label="রিপোর্ট মুছুন" title="মুছুন" onClick={onDelete}><Icon name="trash" size={15} /></button>}
        </div>
        {r.note && <small className="muted">{r.note}</small>}
        {doctor && (
          <div className="ai-draft" aria-live="polite">
            <div className="ai-head"><Icon name="spark" size={15} /> <b>AI-এর খসড়া</b> <small>শুধু ডাক্তারের জন্য, রোগী দেখেন না। ভুল হতে পারে, মিলিয়ে নিন।</small></div>
            {reading ? <p className="muted sm">AI রিপোর্ট পড়ছে…</p>
              : r.ai_at ? (<>
                <div className="ai-kind">{KIND[r.ai_kind] || ''}{r.ai_quality === 'poor' && <span className="pill pill-warn">ছবি পরিষ্কার না, আবার তুলুন</span>}</div>
                {r.ai_summary && <p className="ai-summary">{r.ai_summary}</p>}
                {findings.length > 0 && (
                  <details open={flagged.length > 0 && flagged.length <= 8}>
                    <summary>{r.ai_kind === 'lab' ? `সব মান (${bn(findings.length)}টা${flagged.length ? `, স্বাভাবিক নয় ${bn(flagged.length)}টা` : ''})` : `যা দেখা যাচ্ছে (${bn(findings.length)})`}</summary>
                    <table className="ai-table"><tbody>
                      {findings.map((f, i) => (
                        <tr key={i} className={FLAG[f.flag]?.[1] || ''}>
                          <th scope="row">{f.name}</th>
                          <td>{[f.value, f.unit].filter(Boolean).join(' ')}{f.range && <small className="muted"> ({f.range})</small>}</td>
                          <td>{[FLAG[f.flag]?.[0], f.note !== FLAG[f.flag]?.[0] && f.note].filter(Boolean).join(' · ')}</td>
                        </tr>
                      ))}
                    </tbody></table>
                  </details>
                )}
                <button type="button" className="link-btn" onClick={onAnalyze}>আবার পড়ুন</button>
              </>)
              : r.ai_error ? <p className="sm">AI পড়তে পারেনি ({errText(r.ai_error)}). <button type="button" className="link-btn" onClick={onAnalyze}>আবার চেষ্টা</button></p>
              : <p className="sm muted">দরকার হলে AI রিপোর্টটা পড়ে খসড়া লিখে দেবে। <button type="button" className="btn btn-ghost btn-sm" onClick={onAnalyze}><Icon name="spark" size={14} /> AI দিয়ে পড়ুন</button></p>}
          </div>
        )}
        {doctor ? (
          <div className="sr-review">
            {aiLines.length > 0 && !r.reviewed_at && <TickList title="AI-এর লাইন: যেগুলো ঠিক, টিক দিয়ে নোটে নিন" lines={aiLines} onAdd={(picked) => setNote((n) => [n.trim(), ...picked].filter(Boolean).join('\n'))} />}
            <QuickMarks testName={r.test_name} marks={marks} onChange={setMarks} />
            <label className="sr-note">ডাক্তারের নোট<textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="AI-এর লাইনে টিক দিন, বা নিচে নিজে লিখুন" /></label>
            <BanglishLine kind="report" placeholder="নিজে লিখুন (Banglish e likhle Bangla hobe): sugar beshi, control er por dat tola" onAdd={(t) => setNote((n) => [n.trim(), t].filter(Boolean).join('\n'))} />
            {r.reviewed_at
              ? <div className="row-gap">{changed && <button type="button" className="btn btn-primary btn-sm" onClick={() => onReview(true, note, marks)}>বদল সেভ</button>}<button type="button" className="btn btn-ghost btn-sm" onClick={() => onReview(false, note, marks)}>টিক তুলে নিন</button></div>
              : <button type="button" className="btn btn-primary btn-sm" onClick={() => onReview(true, note, marks)}><Icon name="check" size={16} /> দেখেছি</button>}
          </div>
        ) : (<>
          {markText && <p className="sm"><b>ডাক্তারের ফলাফল:</b> {markText}</p>}
          {r.doctor_note && <p className="sm"><b>ডাক্তারের নোট:</b> {r.doctor_note}</p>}
        </>)}
      </div>
    </li>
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
      <div className="panel-head"><h3>রিপোর্ট: ডাক্তারের দেখা বাকি ({bn(rows.length)})</h3></div>
      <ul className="plain-list">
        {rows.map((r) => (
          <li key={r.id}><Link to={`/admin/patients/${r.patient?.id}`}><b>{r.patient?.name}</b> · {r.test_name || 'রিপোর্ট'}</Link> <small className="muted">{r.patient?.code} · {fmtDate(String(r.created_at).slice(0, 10), 'bn')}{r.source === 'patient' ? ' · রোগী দিয়েছেন' : ''}</small></li>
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
