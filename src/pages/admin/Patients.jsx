import QrCard from '../../site/QrCard'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { db } from '../../lib/db'
import { fmtDate } from '../../lib/slots'
import { Icon } from '../../components/Illustrations'
import { PatientBilling } from './Billing'
import { PatientQr, PatientReports } from './Extras'
import { useRole } from './role'
import { Spinner, Toast } from '../../components/ui'

const EMPTY = { name: '', age: '', sex: '', phone: '', email: '', address: '', blood_group: '', medical_history: '', notes: '' }

export function PatientForm({ initial, onSaved, onCancel }) {
  const [p, setP] = useState({ ...EMPTY, ...initial })
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const f = (k) => ({ value: p[k] ?? '', onChange: (e) => setP({ ...p, [k]: e.target.value }) })
  const save = async (e) => {
    e.preventDefault(); setErr(''); setBusy(true)
    try {
      const row = { ...p, age: p.age === '' || p.age === null ? null : Number(p.age) }
      onSaved(await db.savePatient(row))
    } catch (ex) { setErr(ex.message) } finally { setBusy(false) }
  }
  return (
    <form className="form-grid" onSubmit={save}>
      <label className="span2">Full name *<input {...f('name')} required /></label>
      <label>Age<input type="number" min="0" max="120" {...f('age')} /></label>
      <label>Sex
        <select {...f('sex')}><option value="">—</option><option value="M">Male</option><option value="F">Female</option><option value="O">Other</option></select>
      </label>
      <label>Mobile *<input {...f('phone')} required placeholder="01XXXXXXXXX" /></label>
      <label>Email<input type="email" {...f('email')} /></label>
      <label>Blood group<input {...f('blood_group')} placeholder="B+" /></label>
      <label className="span2">Address<input {...f('address')} /></label>
      <label className="full-col">Medical history (P/M/H) — allergies, diabetes, BP, pregnancy, medicines<textarea rows={2} {...f('medical_history')} /></label>
      <label className="full-col">Notes<textarea rows={2} {...f('notes')} /></label>
      {err && <div className="err full-col">{err}</div>}
      <div className="full-col row-gap">
        <button className="btn btn-primary" disabled={busy}>{busy ? '…' : 'Save patient'}</button>
        {onCancel && <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  )
}

export function Modal({ title, children, onClose }) {
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])
  return (
    <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="panel-head"><h3>{title}</h3><button className="icon-btn" onClick={onClose}><Icon name="x" /></button></div>
        {children}
      </div>
    </div>
  )
}

export function Patients() {
  const nav = useNavigate()
  const [params] = useSearchParams()
  const [q, setQ] = useState(params.get('q') || '')
  const [rows, setRows] = useState(null)
  const [adding, setAdding] = useState(false)
  useEffect(() => {
    const id = setTimeout(() => db.listPatients(q).then(setRows), 250)
    return () => clearTimeout(id)
  }, [q])
  return (
    <div>
      <div className="title-row">
        <h1 className="admin-h1">Patients</h1>
        <button className="btn btn-primary" onClick={() => setAdding(true)}><Icon name="plus" size={18} /> New patient</button>
      </div>
      <div className="quick-find"><Icon name="search" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by patient ID, name or phone" autoFocus /></div>
      {!rows ? <Spinner label="Loading…" /> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Patient ID</th><th>Name</th><th>Age/Sex</th><th>Mobile</th><th>Registered</th></tr></thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id} onClick={() => nav(`/admin/patients/${p.id}`)}>
                  <td><b className="code">{p.code}</b></td>
                  <td>{p.name}</td>
                  <td>{p.age ?? '—'} {p.sex}</td>
                  <td>{p.phone}</td>
                  <td className="muted">{fmtDate(p.created_at)}</td>
                </tr>
              ))}
              {rows.length === 0 && <tr><td colSpan={5} className="muted">No patients found.</td></tr>}
            </tbody>
          </table>
        </div>
      )}
      {adding && (
        <Modal title="New patient" onClose={() => setAdding(false)}>
          <PatientForm onSaved={(p) => nav(`/admin/patients/${p.id}`)} onCancel={() => setAdding(false)} />
        </Modal>
      )}
    </div>
  )
}

export function PatientDetail() {
  const { id } = useParams()
  const nav = useNavigate()
  const role = useRole()
  const [p, setP] = useState(undefined)
  const [cases, setCases] = useState([])
  const [rxs, setRxs] = useState([])
  const [editing, setEditing] = useState(false)
  const [newCase, setNewCase] = useState(null)
  const [msg, setMsg] = useState('')

  const load = async () => {
    const pt = await db.getPatient(id)
    setP(pt)
    if (pt) {
      setCases(await db.listCases(pt.id))
      setRxs(await db.listPrescriptions({ patientId: pt.id }))
    }
  }
  useEffect(() => { load() }, [id]) // eslint-disable-line react-hooks/exhaustive-deps

  if (p === undefined) return <Spinner label="Loading…" />
  if (!p) return <p>Patient not found. <Link to="/admin/patients">Back</Link></p>

  const saveCase = async (e) => {
    e.preventDefault()
    const c = await db.saveCase({ ...newCase, patient_id: p.id })
    setNewCase(null); setMsg(`Case ${c.code} saved`); load()
  }
  const toggleCase = async (c) => { await db.saveCase({ id: c.id, status: c.status === 'ongoing' ? 'closed' : 'ongoing' }); load() }
  // Doctor only, for test entries: the patient goes with every prescription, case, bill, payment,
  // report, follow-up note and appointment. Typing the patient ID guards against a wrong tap.
  const removePatient = async () => {
    const typed = window.prompt(`${p.name} (${p.code}) আর তাঁর সব প্রেসক্রিপশন, বিল, জমা, রিপোর্ট ও অ্যাপয়েন্টমেন্ট পুরোপুরি মুছে যাবে। এটা ফেরানো যাবে না।\n\nনিশ্চিত হলে রোগীর আইডি লিখুন: ${p.code}`)
    if (typed === null) return
    if (typed.trim().toUpperCase() !== p.code.toUpperCase()) { setMsg('আইডি মেলেনি, কিছু মোছা হয়নি'); return }
    try { await db.deletePatient(p.id); nav('/admin/patients', { replace: true }) } catch (e) { setMsg(`হয়নি: ${e.message}`) }
  }
  const removeRx = async (r) => {
    if (!window.confirm(`প্রেসক্রিপশন ${r.code} মুছে ফেলবেন? এটা ফেরানো যাবে না।`)) return
    try { await db.deletePrescription(r.id); setMsg(`${r.code} মুছে ফেলা হয়েছে`); load() } catch (e) { setMsg(`হয়নি: ${e.message}`) }
  }

  return (
    <div>
      <Link to="/admin/patients" className="back"><Icon name="arrow" size={16} /> Patients</Link>
      <div className="pt-head panel">
        <div className="pt-avatar big">{p.name[0]}</div>
        <div className="grow">
          <div className="code">{p.code}</div>
          <h1 className="admin-h1 m0">{p.name}</h1>
          <div className="muted">{[p.age && `${p.age} years`, p.sex, p.blood_group].filter(Boolean).join(' · ')}</div>
          <div className="pt-contacts">
            <a href={`tel:${p.phone}`}><Icon name="phone" size={16} /> {p.phone}</a>
            {p.email && <a href={`mailto:${p.email}`}><Icon name="mail" size={16} /> {p.email}</a>}
            {p.address && <span><Icon name="pin" size={16} /> {p.address}</span>}
          </div>
          {p.medical_history && <div className="alert-line"><b>P/M/H:</b> {p.medical_history}</div>}
        </div>
        <div className="col-gap">
          {role === 'doctor' && <button className="btn btn-primary" onClick={() => nav(`/admin/rx/new?patient=${p.id}`)}><Icon name="rx" size={18} /> New prescription</button>}
          <button className="btn btn-ghost" onClick={() => setEditing(true)}><Icon name="edit" size={16} /> Edit details</button>
          {role === 'doctor' && <button className="btn btn-ghost btn-sm danger-text" onClick={removePatient}><Icon name="trash" size={15} /> রোগী মুছুন</button>}
        </div>
      </div>

      <PatientReports patient={p} prescriptions={rxs} role={role} />
      <PatientBilling patient={p} />

      <div className="dash-grid">
        <div className="panel">
          <div className="panel-head"><h3>Cases</h3><button className="btn btn-outline btn-sm" onClick={() => setNewCase({ title: '', chief_complaint: '', status: 'ongoing', notes: '' })}><Icon name="plus" size={16} /> New case</button></div>
          {cases.length === 0 && <p className="muted">No cases yet. A case groups the visits for one problem (e.g. “RCT 46”).</p>}
          {cases.map((c) => (
            <div key={c.id} className="case-row">
              <div>
                <b className="code">{c.code}</b> {c.title}
                <div className="muted sm">{c.chief_complaint} · opened {fmtDate(c.created_at)}</div>
                <div className="muted sm">{rxs.filter((r) => r.case_id === c.id).length} prescription(s)</div>
              </div>
              <div className="col-gap">
                <button className={`status s-${c.status === 'ongoing' ? 'confirmed' : 'completed'}`} onClick={() => toggleCase(c)}>{c.status}</button>
                {role === 'doctor' && <button className="btn btn-ghost btn-sm" onClick={() => nav(`/admin/rx/new?patient=${p.id}&case=${c.id}`)}>+ Rx</button>}
              </div>
            </div>
          ))}
        </div>
        <div className="panel">
          <div className="panel-head"><h3>Prescriptions ({rxs.length})</h3></div>
          {rxs.length === 0 && <p className="muted">No prescriptions yet.</p>}
          {rxs.map((r) => (
            <div key={r.id} className="mini-row-wrap">
              <Link to={`/admin/rx/${r.id}`} className="mini-row link">
                <b>{r.code}</b>
                <span>{fmtDate(r.visit_date)}<small className="muted"> · {(r.cc || '').split('\n')[0]}</small></span>
                <Icon name="arrow" size={16} />
              </Link>
              {role === 'doctor' && <button className="icon-btn" title={`${r.code} মুছুন`} aria-label={`${r.code} মুছুন`} onClick={() => removeRx(r)}><Icon name="trash" size={15} /></button>}
            </div>
          ))}
        </div>
      </div>

      <div className="dash-grid">
        <div className="panel">
          <div className="panel-head"><h3>ভিজিট টাইমলাইন · Visit history</h3><span className="muted sm">{rxs.length} visit(s)</span></div>
          {rxs.length === 0 && <p className="muted">No visits yet.</p>}
          <ol className="timeline">
            {[...rxs].sort((a, b) => String(b.visit_date).localeCompare(String(a.visit_date))).map((r, i) => (
              <li key={r.id} className={i === 0 ? 'first' : ''}>
                <div className="tl-head"><b>{(r.cc || r.treatment_done || r.code || '').split('\n')[0]}</b><span className="muted sm">{fmtDate(r.visit_date)}</span></div>
                {r.treatment_done && <div className="muted sm">করা হয়েছে: {r.treatment_done.split('\n')[0]}</div>}
                {r.next_visit && <div className="muted sm">Next visit: {fmtDate(r.next_visit)}</div>}
                <Link to={`/admin/rx/${r.id}`} className="tl-rx">{r.code} →</Link>
              </li>
            ))}
          </ol>
        </div>
        <div className="panel">
          <div className="panel-head"><h3>QR কার্ড · Patient card</h3></div>
          <QrCard patient={p} />
          <PatientQr patient={p} onChange={setP} />
        </div>
      </div>

      {editing && (
        <Modal title={`Edit ${p.code}`} onClose={() => setEditing(false)}>
          <PatientForm initial={p} onSaved={(np) => { setP(np); setEditing(false); setMsg('Saved') }} onCancel={() => setEditing(false)} />
        </Modal>
      )}
      {newCase && (
        <Modal title="New case" onClose={() => setNewCase(null)}>
          <form className="form-grid" onSubmit={saveCase}>
            <label className="full-col">Case title *<input value={newCase.title} onChange={(e) => setNewCase({ ...newCase, title: e.target.value })} required placeholder="e.g. RCT – lower right molar (46)" /></label>
            <label className="full-col">Chief complaint<textarea rows={2} value={newCase.chief_complaint} onChange={(e) => setNewCase({ ...newCase, chief_complaint: e.target.value })} /></label>
            <label className="full-col">Assessment / notes<textarea rows={3} value={newCase.notes} onChange={(e) => setNewCase({ ...newCase, notes: e.target.value })} /></label>
            <div className="full-col"><button className="btn btn-primary">Save case</button></div>
          </form>
        </Modal>
      )}
      <Toast msg={msg} onDone={() => setMsg('')} />
    </div>
  )
}
