import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { db } from '../../lib/db'
import { COMMON_MEDICINES, DOCTORS, DOSE_PRESETS, DURATION_PRESETS, TIMING_PRESETS } from '../../lib/clinic'
import { fmtDate, todayYmd } from '../../lib/slots'
import { patientLink } from '../../lib/config'
import { useRole } from './role'
import { emailReady, rxWhatsAppText, sendRxEmail, waLink } from '../../lib/notify'
import { CONFIG } from '../../lib/config'
import { sheetToPdf, downloadBlob, sharePdf } from '../../lib/pdf'
import PrescriptionSheet from '../../components/PrescriptionSheet'
import { FitSheet, Spinner, Toast } from '../../components/ui'
import { Icon } from '../../components/Illustrations'
import { Modal, PatientForm } from './Patients'
import { BilingualBox, Choice, LineChips, MoreChips, ComplaintBox, complaintItems, DoseControl, DURATIONS, MedicineSearch, numbered, TIMINGS } from './RxTools'
import { DueBadge, PatientBilling } from './Billing'
import { splitBilingual } from '../../lib/bilingual'
import { OE_PRESETS, PLAN_PRESETS, PMH_PRESETS, TREATMENT_PRESETS } from '../../lib/presets'
import { TEST_NAMES } from '../../lib/tests'

const BLANK_MED = { name: '', dose: '', timing: 'খাবারের পরে', duration: '', note: '' }

export function RxList() {
  const role = useRole()
  const nav = useNavigate()
  const [rows, setRows] = useState(null)
  const [q, setQ] = useState('')
  useEffect(() => { db.listPrescriptions({ limit: 300 }).then(setRows) }, [])
  const s = q.trim().toLowerCase()
  const shown = (rows || []).filter((r) => !s || r.code.toLowerCase().includes(s) || r.patient?.name?.toLowerCase().includes(s) || r.patient?.code?.toLowerCase().includes(s))
  return (
    <div>
      <div className="title-row">
        <h1 className="admin-h1">Prescriptions</h1>
        {role === 'doctor' && <Link to="/admin/rx/new" className="btn btn-primary"><Icon name="plus" size={18} /> New prescription</Link>}
      </div>
      <div className="quick-find"><Icon name="search" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search Rx no., patient ID or name" /></div>
      {!rows ? <Spinner label="Loading…" /> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Rx No</th><th>Date</th><th>Patient</th><th>Complaint</th><th>Doctor</th></tr></thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.id} onClick={() => nav(`/admin/rx/${r.id}`)}>
                  <td><b className="code">{r.code}</b></td>
                  <td>{fmtDate(r.visit_date)}</td>
                  <td>{r.patient?.name} <small className="muted">{r.patient?.code}</small></td>
                  <td className="muted">{(r.cc || '').split('\n')[0].slice(0, 50)}</td>
                  <td className="muted">{DOCTORS.find((d) => d.id === r.doctor)?.name}</td>
                </tr>
              ))}
              {shown.length === 0 && <tr><td colSpan={5} className="muted">Nothing here yet.</td></tr>}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

function PatientPicker({ onPick }) {
  const [q, setQ] = useState('')
  const [rows, setRows] = useState([])
  const [adding, setAdding] = useState(false)
  useEffect(() => {
    const id = setTimeout(() => db.listPatients(q).then((r) => setRows(r.slice(0, 8))), 200)
    return () => clearTimeout(id)
  }, [q])
  return (
    <div className="panel">
      <div className="panel-head"><h3>Choose patient</h3><button className="btn btn-outline btn-sm" onClick={() => setAdding(true)}><Icon name="plus" size={16} /> New patient</button></div>
      <div className="quick-find"><Icon name="search" /><input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Patient ID, name or phone" /></div>
      {rows.map((p) => (
        <button key={p.id} className="mini-row link full" onClick={() => onPick(p)}>
          <b className="code">{p.code}</b><span>{p.name} <small className="muted">· {p.phone}</small></span><Icon name="arrow" size={16} />
        </button>
      ))}
      {adding && <Modal title="New patient" onClose={() => setAdding(false)}><PatientForm onSaved={(p) => { setAdding(false); onPick(p) }} onCancel={() => setAdding(false)} /></Modal>}
    </div>
  )
}

export function RxEditor() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const nav = useNavigate()
  const [patient, setPatient] = useState(null)
  const [cases, setCases] = useState([])
  const [rx, setRx] = useState(null)
  const [newCaseTitle, setNewCaseTitle] = useState('')
  const [prev, setPrev] = useState(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  useEffect(() => {
    (async () => {
      if (id) {
        const r = await db.getPrescription(id)
        setPatient(r.patient); setRx({ ...r, medicines: r.medicines?.length ? r.medicines : [{ ...BLANK_MED }] })
        setCases(await db.listCases(r.patient_id))
      } else {
        const pid = params.get('patient')
        const base = { doctor: DOCTORS[0].id, visit_date: todayYmd(), cc: '', oe: '', pmh: '', treatment_plan: '', advice: '', treatment_done: '', investigations: '', medicines: [{ ...BLANK_MED }], next_visit: '', case_id: params.get('case') || '' }
        if (pid) {
          const p = await db.getPatient(pid)
          setPatient(p); setCases(await db.listCases(p.id))
          base.pmh = p.medical_history || ''
        }
        setRx(base)
      }
    })().catch((e) => setErr(e.message))
  }, [id]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!patient?.id) return
    db.listPrescriptions({ patientId: patient.id, limit: 20 })
      .then((rs) => setPrev(rs.filter((r) => r.id !== id).sort((a, b) => (b.visit_date || '').localeCompare(a.visit_date || '')).slice(0, 5)))
      .catch(() => setPrev([]))
  }, [patient?.id, id])

  const pick = async (p) => {
    setPatient(p); setCases(await db.listCases(p.id))
    setRx((r) => ({ ...r, pmh: r.pmh || p.medical_history || '' }))
  }

  if (err && !rx) return <div className="err">{err}</div>
  if (!rx) return <Spinner label="Loading…" />
  if (!patient) return (<div><h1 className="admin-h1">New prescription</h1><PatientPicker onPick={pick} /></div>)

  const f = (k) => ({ value: rx[k] ?? '', onChange: (e) => setRx({ ...rx, [k]: e.target.value }) })
  const setMed = (i, patch) => setRx({ ...rx, medicines: rx.medicines.map((m, j) => (j === i ? { ...m, ...patch } : m)) })
  const caseObj = cases.find((c) => c.id === rx.case_id) || (rx.case_id === '__new' && newCaseTitle ? { code: 'NEW', title: newCaseTitle } : null)

  const save = async () => {
    setErr(''); setBusy(true)
    try {
      let caseId = rx.case_id || null
      if (caseId === '__new') {
        if (!newCaseTitle.trim()) throw new Error('Give the new case a title')
        caseId = (await db.saveCase({ patient_id: patient.id, title: newCaseTitle.trim(), chief_complaint: rx.cc, status: 'ongoing', notes: '' })).id
      }
      const row = {
        id: rx.id, patient_id: patient.id, case_id: caseId, doctor: rx.doctor, visit_date: rx.visit_date,
        cc: rx.cc, oe: rx.oe, pmh: rx.pmh, treatment_plan: rx.treatment_plan, advice: rx.advice, treatment_done: rx.treatment_done, investigations: rx.investigations || '', print_en: !!rx.print_en,
        medicines: rx.medicines.filter((m) => m.name.trim()), next_visit: rx.next_visit || null,
      }
      if (!row.id) delete row.id
      const saved = await db.savePrescription(row)
      nav(`/admin/rx/${saved.id}`, { replace: true })
    } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }

  return (
    <div>
      <div className="title-row">
        <h1 className="admin-h1">{rx.id ? `Edit ${rx.code}` : 'New prescription'}</h1>
        <div className="row-gap">
          <button className="btn btn-ghost" onClick={() => nav(-1)}>Cancel</button>
          <button className="btn btn-primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save prescription'}</button>
        </div>
      </div>
      {err && <div className="err">{err}</div>}
      <div className="rx-editor">
        <div className="rx-form">
          <div className="panel">
            <div className="pt-strip">
              <div className="pt-avatar">{patient.name[0]}</div>
              <div className="grow"><b>{patient.name}</b><div className="muted sm">{patient.code} · {patient.age ?? '—'} {patient.sex} · {patient.phone}</div></div>
              <DueBadge patientId={patient.id} />
              {!rx.id && <button className="btn btn-ghost btn-sm" onClick={() => setPatient(null)}>Change</button>}
            </div>
            <div className="form-grid">
              <label className="span2">Doctor
                <select {...f('doctor')}>{DOCTORS.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select>
              </label>
              <label className="span2">Date<input type="date" {...f('visit_date')} /></label>
              <label className="full-col">Case
                <select value={rx.case_id || ''} onChange={(e) => setRx({ ...rx, case_id: e.target.value })}>
                  <option value="">— No case —</option>
                  {cases.map((c) => <option key={c.id} value={c.id}>{c.code} · {c.title} ({c.status})</option>)}
                  <option value="__new">+ New case…</option>
                </select>
              </label>
              {rx.case_id === '__new' && <label className="full-col">New case title<input value={newCaseTitle} onChange={(e) => setNewCaseTitle(e.target.value)} placeholder="e.g. Scaling & polishing" /></label>}
            </div>
          </div>

          {prev && prev.length > 0 && (
            <div className="panel prev-visits">
              <div className="panel-head"><h3>আগের ভিজিট</h3><span className="muted sm">রোগী আগে কী কী সমস্যা নিয়ে এসেছিলেন</span></div>
              {prev.map((p) => {
                const its = complaintItems(p.cc)
                return (
                  <div key={p.id} className="pv-row">
                    <div className="pv-date">{fmtDate(p.visit_date, 'bn', { day: 'numeric', month: 'short', year: 'numeric' })}<small>{p.code}</small></div>
                    <div className="pv-body">
                      {its.length ? <ol>{its.map((t, i) => <li key={i}>{t}</li>)}</ol> : <span className="muted">C/C লেখা নেই</span>}
                      {(p.treatment_done || p.treatment_plan) && <small>{p.treatment_done && <>করা হয়েছে: {splitBilingual(p.treatment_done)[0]}</>}{p.treatment_done && p.treatment_plan && ' · '}{p.treatment_plan && <>পরিকল্পনা: {p.treatment_plan}</>}</small>}
                    </div>
                    {its.length > 0 && <button type="button" className="btn btn-ghost btn-sm" title="এই সমস্যাগুলো আজকের C/C-তে যোগ করুন"
                      onClick={() => setRx((r) => ({ ...r, cc: numbered([...complaintItems(r.cc), ...its.filter((t) => !complaintItems(r.cc).includes(t))]) }))}>+ যোগ</button>}
                  </div>
                )
              })}
            </div>
          )}

          <div className="panel form-grid">
            <div className="full-col"><ComplaintBox value={rx.cc} onChange={(cc) => setRx((r) => ({ ...r, cc }))} /></div>
            <div className="full-col field-chips"><label>O/E — On examination<textarea rows={2} {...f('oe')} /></label>
              <LineChips presets={OE_PRESETS} value={rx.oe} onChange={(v) => setRx((r) => ({ ...r, oe: v }))} /></div>
            <div className="full-col field-chips"><label>P/M/H — Past medical history<textarea rows={2} {...f('pmh')} /></label>
              <LineChips presets={PMH_PRESETS} value={rx.pmh} onChange={(v) => setRx((r) => ({ ...r, pmh: v }))} /></div>
            <div className="full-col field-chips"><label>চিকিৎসা পরিকল্পনা · Treatment plan<textarea rows={2} {...f('treatment_plan')} /></label>
              <LineChips presets={PLAN_PRESETS} value={rx.treatment_plan} onChange={(v) => setRx((r) => ({ ...r, treatment_plan: v }))} /></div>
            <div className="full-col rxt-advice-wrap"><h3>যা করা হয়েছে · Treatment done</h3>
              <BilingualBox kind="treatment" presets={TREATMENT_PRESETS} showEn={!!rx.print_en} value={rx.treatment_done} onChange={(v) => setRx((r) => ({ ...r, treatment_done: v }))} placeholder="46 e filling kora hoyeche" /></div>
            <div className="full-col"><TestsBox value={rx.investigations || ''} onChange={(v) => setRx((r) => ({ ...r, investigations: v }))} /></div>
          </div>

          <div className="panel">
            <div className="panel-head"><h3>℞ Medicines</h3><button className="btn btn-outline btn-sm" onClick={() => setRx({ ...rx, medicines: [...rx.medicines, { ...BLANK_MED }] })}><Icon name="plus" size={16} /> Add</button></div>
            <MedicineSearch onAdd={(name, def = {}) => {
              const meds = rx.medicines.filter((m) => m.name.trim())
              const preset = Object.fromEntries(Object.entries(def).filter(([, v]) => v))
              setRx({ ...rx, medicines: [...meds, { ...BLANK_MED, name, ...preset }] })
            }} />
            {rx.medicines.map((m, i) => (
              <div key={i} className="med-row rxt-med">
                <span className="med-n">{i + 1}</span>
                <input className="med-name" placeholder="ওষুধের নাম ও শক্তি" value={m.name} onChange={(e) => setMed(i, { name: e.target.value })} />
                <DoseControl value={m.dose} onChange={(v) => setMed(i, { dose: v })} />
                <Choice label="কখন" value={m.timing} options={TIMINGS} onChange={(v) => setMed(i, { timing: v })} />
                <Choice label="কত দিন" value={m.duration} options={DURATIONS} onChange={(v) => setMed(i, { duration: v })} />
                <button className="icon-btn" title="Remove" aria-label="ওষুধ সরান" onClick={() => setRx({ ...rx, medicines: rx.medicines.filter((_, j) => j !== i) })}><Icon name="trash" size={16} /></button>
              </div>
            ))}
            <div className="rxt-advice-wrap"><h3>পরামর্শ · Advice</h3><BilingualBox showEn={!!rx.print_en} value={rx.advice} onChange={(v) => setRx((r) => ({ ...r, advice: v }))} /></div>
            <label className="rxt-en-toggle mt"><input type="checkbox" checked={!!rx.print_en} onChange={(e) => setRx((r) => ({ ...r, print_en: e.target.checked }))} />
              <span><b>ইংরেজিও ছাপুন</b> · পরামর্শ আর "যা করা হয়েছে"-র নিচে ইংরেজি লাইন ছোট করে ছাপা হবে (বিদেশি বা ইংরেজি-পড়া রোগীর জন্য)। না চাপলে শুধু বাংলা।</span></label>
            <label className="mt">Next visit<input type="date" {...f('next_visit')} /></label>
          </div>
          <StaffMoney patient={patient} suggestTitle={(rx.treatment_done || rx.treatment_plan || '').split('\n')[0]} />
        </div>
        <div className="rx-preview">
          <div className="preview-label">Live preview</div>
          <FitSheet><PrescriptionSheet rx={{ ...rx, case: caseObj }} patient={patient} /></FitSheet>
        </div>
      </div>
    </div>
  )
}

// Money for this patient, shown to the doctor and staff only. It sits outside the prescription sheet,
// so it is never printed, made into the PDF, sent on WhatsApp or shown in the patient portal.
function StaffMoney({ patient, suggestTitle }) {
  if (!patient?.id) return null
  return (
    <div className="staff-only">
      <div className="staff-only-note"><Icon name="shield" size={15} /> শুধু ডাক্তার ও স্টাফ দেখবেন: এই অংশ প্রেসক্রিপশনে ছাপা হয় না, রোগীর কাছে যায় না।</div>
      <PatientBilling patient={patient} suggestTitle={suggestTitle} />
    </div>
  )
}

export function RxView() {
  const role = useRole()
  const { id } = useParams()
  const nav = useNavigate()
  const ref = useRef(null)
  const [rx, setRx] = useState(null)
  const [busy, setBusy] = useState('')
  const [msg, setMsg] = useState('')
  useEffect(() => { db.getPrescription(id).then(setRx).catch((e) => setMsg(e.message)) }, [id])
  if (!rx) return <Spinner label="Loading…" />
  const p = rx.patient
  const name = `${p.code}-${rx.code}.pdf`

  const run = (k, fn) => async () => { setBusy(k); try { await fn() } catch (e) { setMsg(e.message) } finally { setBusy('') } }
  const pdf = run('pdf', async () => downloadBlob(await sheetToPdf(ref.current), name))
  const share = run('share', async () => {
    const blob = await sheetToPdf(ref.current)
    if (!(await sharePdf(blob, name, rxWhatsAppText(rx, p)))) {
      downloadBlob(blob, name)
      setMsg('PDF downloaded — attach it in WhatsApp. (Direct file sharing works on phones.)')
    }
  })
  const email = run('email', async () => {
    if (!p.email) throw new Error('This patient has no email address. Add one in the patient details.')
    if (emailReady(CONFIG.emailjs.rxTemplate)) { await sendRxEmail(rx, p); setMsg(`Email sent to ${p.email}`) }
    else window.location.href = `mailto:${p.email}?subject=${encodeURIComponent(`Prescription ${rx.code} — Dr. Rayhan's Dental`)}&body=${encodeURIComponent(rxWhatsAppText(rx, p))}`
  })

  const remove = run('del', async () => {
    if (!window.confirm(`প্রেসক্রিপশন ${rx.code} পুরোপুরি মুছে ফেলবেন? এটা ফেরানো যাবে না। (রোগী, বিল আর রিপোর্ট থেকে যাবে)`)) return
    await db.deletePrescription(rx.id)
    nav(`/admin/patients/${p.id}`, { replace: true })
  })

  return (
    <div>
      <Link to={`/admin/patients/${p.id}`} className="back"><Icon name="arrow" size={16} /> {p.name} ({p.code})</Link>
      <div className="title-row">
        <h1 className="admin-h1">{rx.code} <small className="muted">· {fmtDate(rx.visit_date)}</small></h1>
      </div>
      <div className="sheet-actions sticky">
        <button className="btn btn-primary" onClick={() => window.print()}><Icon name="print" size={18} /> Print</button>
        <button className="btn btn-glass" onClick={pdf} disabled={!!busy}><Icon name="download" size={18} /> {busy === 'pdf' ? 'Making PDF…' : 'Download PDF'}</button>
        <button className="btn btn-glass" onClick={share} disabled={!!busy}><Icon name="share" size={18} /> {busy === 'share' ? '…' : 'Share PDF'}</button>
        <a className="btn btn-wa" href={waLink(p.phone, rxWhatsAppText(rx, p))} target="_blank" rel="noreferrer"><Icon name="wa" size={18} /> WhatsApp</a>
        <button className="btn btn-glass" onClick={email} disabled={!!busy}><Icon name="mail" size={18} /> Email</button>
        {role === 'doctor' && <button className="btn btn-ghost" onClick={() => nav(`/admin/rx/${rx.id}/edit`)}><Icon name="edit" size={18} /> Edit</button>}
        <button className="btn btn-ghost" onClick={() => { navigator.clipboard?.writeText(patientLink(p)); setMsg('রোগীর লিংক কপি হয়েছে') }}>Copy portal link</button>
        {role === 'doctor' && <button className="btn btn-ghost btn-danger" onClick={remove} disabled={!!busy}><Icon name="trash" size={18} /> {busy === 'del' ? 'মুছছে…' : 'মুছুন'}</button>}
      </div>
      <div className="sheet-stage">
        <FitSheet><div className="print-area"><PrescriptionSheet ref={ref} rx={rx} patient={p} /></div></FitSheet>
      </div>
      <StaffMoney patient={p} suggestTitle={(rx.treatment_done || rx.treatment_plan || '').split('\n')[0]} />
      <Toast msg={msg} onDone={() => setMsg('')} />
    </div>
  )
}

// Tests the doctor asks for, one per line. The patient sees each one on their QR page with an
// "upload report" button, and staff see them when adding a report.
function TestsBox({ value, onChange }) {
  const lines = value.split('\n').map((x) => x.trim()).filter(Boolean)
  const toggle = (t) => onChange((lines.includes(t) ? lines.filter((x) => x !== t) : [...lines, t]).join('\n'))
  return (
    <div className="tests-box">
      <label>পরীক্ষা · Investigation <small className="muted">(যে রিপোর্ট লাগবে টিক দিন বা লিখুন, প্রতি লাইনে একটা। পরের ভিজিটে এগুলো "রিপোর্ট বাকি" দেখাবে; রোগী নিজের পাতা থেকেও দিতে পারবেন)</small>
        <textarea rows={2} value={value} onChange={(e) => onChange(e.target.value)} placeholder="যেমন: OPG X-ray" />
      </label>
      <MoreChips items={TEST_NAMES} isOn={(t) => lines.includes(t)} onToggle={toggle} limit={12} />
    </div>
  )
}
