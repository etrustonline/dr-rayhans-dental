import { useEffect, useState } from 'react'
import { Link, NavLink, Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import { SIcon, ThemeToggle } from '../../site/kit'
import Scan from './Scan'
import { db } from '../../lib/db'
import { DEMO } from '../../lib/config'
import { DEFAULT_SETTINGS, fmtDate, fmtTime, todayYmd } from '../../lib/slots'
import { Icon } from '../../components/Illustrations'
import { LOGO_SRC, Spinner, Toast } from '../../components/ui'
import Appointments from './Appointments'
import { PatientDetail, Patients } from './Patients'
import { RxEditor, RxList, RxView } from './Rx'
import StoriesAdmin from './StoriesAdmin'

export default function AdminApp() {
  const [user, setUser] = useState(undefined)
  useEffect(() => { db.currentUser().then(setUser).catch(() => setUser(null)) }, [])
  if (user === undefined) return <div className="admin-loading"><Spinner label="Loading…" /></div>
  if (!user) return <Login onIn={setUser} />
  return <Shell user={user} onOut={async () => { await db.signOut(); setUser(null) }} />
}

function Login({ onIn }) {
  const [email, setEmail] = useState(DEMO ? 'admin@demo.com' : '')
  const [pw, setPw] = useState(DEMO ? 'demo1234' : '')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e) => {
    e.preventDefault(); setErr(''); setBusy(true)
    try { await db.signIn(email, pw); onIn(await db.currentUser()) } catch (ex) { setErr(ex.message) } finally { setBusy(false) }
  }
  return (
    <div className="login">
      <form className="login-card" onSubmit={submit}>
        <img src={LOGO_SRC} alt="" className="login-logo" />
        <h1>Staff Login</h1>
        <p className="muted">Dr. Rayhan’s Dental — clinic panel</p>
        {DEMO && <div className="notice">Demo mode — login: <b>admin@demo.com</b> / <b>demo1234</b></div>}
        <label>Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="username" /></label>
        <label>Password<input type="password" value={pw} onChange={(e) => setPw(e.target.value)} required autoComplete="current-password" /></label>
        {err && <div className="err">{err}</div>}
        <button className="btn btn-primary full" disabled={busy}>{busy ? '…' : 'Sign in'}</button>
        <Link to="/" className="muted sm center-block">← Back to website</Link>
      </form>
    </div>
  )
}

function Shell({ user, onOut }) {
  const [open, setOpen] = useState(false)
  const links = [
    ['', 'grid', 'Dashboard'],
    ['appointments', 'cal', 'Appointments'],
    ['patients', 'user', 'Patients'],
    ['scan', 'qr', 'QR Scan'],
    ['rx', 'rx', 'Prescriptions'],
    ['stories', 'image', 'Before / After'],
    ['settings', 'gear', 'Settings'],
  ]
  return (
    <div className={`admin ${open ? 'side-open' : ''}`}>
      <aside className="admin-side">
        <Link to="/" className="admin-brand"><img src={LOGO_SRC} alt="" /><span>Dr. Rayhan’s<br /><b>Dental</b></span></Link>
        <nav>
          {links.map(([to, ic, label]) => (
            <NavLink key={to} to={`/admin/${to}`} end={to === ''} onClick={() => setOpen(false)}>
              {ic === 'qr' ? <SIcon name="search" size={18} /> : <Icon name={ic} size={18} />} {label}
            </NavLink>
          ))}
        </nav>
        <Link to="/admin/rx/new" className="btn btn-primary full" onClick={() => setOpen(false)}><Icon name="plus" size={18} /> New Prescription</Link>
        <div className="admin-user">
          <small>{user.email}</small>
          <button className="btn btn-ghost btn-sm" onClick={onOut}><Icon name="logout" size={16} /> Sign out</button>
        </div>
      </aside>
      <div className="admin-main">
        <header className="admin-top">
          <button className="nav-burger show" onClick={() => setOpen(!open)} aria-label="Menu"><Icon name="menu" /></button>
          <span className="muted sm">{fmtDate(todayYmd(), 'en', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</span>
          {DEMO && <span className="pill pill-warn">Demo data</span>}
          <span style={{ marginLeft: 'auto' }}><ThemeToggle /></span>
        </header>
        <div className="admin-body">
          <Routes>
            <Route index element={<Dashboard />} />
            <Route path="appointments" element={<Appointments />} />
            <Route path="patients" element={<Patients />} />
            <Route path="patients/:id" element={<PatientDetail />} />
            <Route path="scan" element={<Scan />} />
            <Route path="rx" element={<RxList />} />
            <Route path="rx/new" element={<RxEditor />} />
            <Route path="rx/:id" element={<RxView />} />
            <Route path="rx/:id/edit" element={<RxEditor />} />
            <Route path="stories" element={<StoriesAdmin />} />
            <Route path="settings" element={<Settings />} />
            <Route path="*" element={<Navigate to="/admin" replace />} />
          </Routes>
        </div>
      </div>
    </div>
  )
}

function Dashboard() {
  const nav = useNavigate()
  const [data, setData] = useState(null)
  const [q, setQ] = useState('')
  useEffect(() => {
    const today = todayYmd()
    Promise.all([db.listAppointments({ from: today }), db.listPatients(''), db.listPrescriptions({ limit: 6 })])
      .then(([appts, pts, rxs]) => setData({ appts, pts, rxs, today }))
  }, [])
  if (!data) return <Spinner label="Loading…" />
  const todays = data.appts.filter((a) => a.appt_date === data.today && a.status !== 'cancelled')
  const upcoming = data.appts.filter((a) => a.status !== 'cancelled')
  const find = async (e) => {
    e.preventDefault()
    const p = await db.getPatient(q.trim())
    if (p) nav(`/admin/patients/${p.id}`)
    else nav(`/admin/patients?q=${encodeURIComponent(q)}`)
  }
  return (
    <div>
      <h1 className="admin-h1">Dashboard</h1>
      <form className="quick-find" onSubmit={find}>
        <Icon name="search" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Patient ID (DRD-1001), name or phone — press Enter" />
      </form>
      <div className="stat-row">
        <div className="stat"><small>Today’s appointments</small><b>{todays.length}</b></div>
        <div className="stat"><small>Upcoming (all)</small><b>{upcoming.length}</b></div>
        <div className="stat"><small>Pending confirmation</small><b>{upcoming.filter((a) => a.status === 'pending').length}</b></div>
        <div className="stat"><small>Patients</small><b>{data.pts.length}{data.pts.length >= 100 ? '+' : ''}</b></div>
      </div>
      <div className="dash-grid">
        <div className="panel">
          <div className="panel-head"><h3>Today</h3><Link to="/admin/appointments">All →</Link></div>
          {todays.length === 0 && <p className="muted">No appointments today.</p>}
          {todays.map((a) => (
            <div key={a.id} className="mini-row">
              <b>{fmtTime(a.appt_time)}</b>
              <span>{a.name}<small className="muted"> · {a.phone}</small></span>
              <span className={`status s-${a.status}`}>{a.status}</span>
            </div>
          ))}
        </div>
        <div className="panel">
          <div className="panel-head"><h3>Recent prescriptions</h3><Link to="/admin/rx">All →</Link></div>
          {data.rxs.length === 0 && <p className="muted">None yet.</p>}
          {data.rxs.map((r) => (
            <Link key={r.id} to={`/admin/rx/${r.id}`} className="mini-row link">
              <b>{r.code}</b>
              <span>{r.patient?.name}<small className="muted"> · {r.patient?.code}</small></span>
              <small className="muted">{fmtDate(r.visit_date)}</small>
            </Link>
          ))}
        </div>
      </div>
    </div>
  )
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

function Settings() {
  const [s, setS] = useState(null)
  const [holiday, setHoliday] = useState('')
  const [msg, setMsg] = useState('')
  useEffect(() => { db.getSettings().then(setS) }, [])
  if (!s) return <Spinner label="Loading…" />
  const setSession = (i, patch) => setS({ ...s, sessions: s.sessions.map((x, j) => (j === i ? { ...x, ...patch } : x)) })
  const save = async () => { await db.saveSettings(s); setMsg('Settings saved') }
  return (
    <div>
      <h1 className="admin-h1">Booking settings</h1>
      <div className="panel form-grid">
        <label>Slot length (minutes)
          <select value={s.slotMinutes} onChange={(e) => setS({ ...s, slotMinutes: Number(e.target.value) })}>
            {[10, 15, 20, 30, 45, 60].map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </label>
        <label>Booking open for next (days)
          <input type="number" min="1" max="90" value={s.bookingDaysAhead} onChange={(e) => setS({ ...s, bookingDaysAhead: Number(e.target.value) || 14 })} />
        </label>
        <label>Clinic WhatsApp (with country code)
          <input value={s.clinicWhatsapp} onChange={(e) => setS({ ...s, clinicWhatsapp: e.target.value.replace(/\D/g, '') })} />
        </label>
        {s.sessions.map((x, i) => (
          <div key={x.key} className="session-edit">
            <label className="check"><input type="checkbox" checked={x.enabled} onChange={(e) => setSession(i, { enabled: e.target.checked })} /> {x.key === 'morning' ? 'Morning session' : 'Evening session'}</label>
            <input type="time" value={x.start} onChange={(e) => setSession(i, { start: e.target.value })} />
            <span>to</span>
            <input type="time" value={x.end} onChange={(e) => setSession(i, { end: e.target.value })} />
          </div>
        ))}
        <div className="full-col">
          <b>Closed for online booking on</b>
          <div className="wd-row">
            {WEEKDAYS.map((w, i) => (
              <label key={w} className={`pill-btn ${s.closedWeekdays.includes(i) ? 'on' : ''}`}>
                <input type="checkbox" hidden checked={s.closedWeekdays.includes(i)}
                  onChange={(e) => setS({ ...s, closedWeekdays: e.target.checked ? [...s.closedWeekdays, i] : s.closedWeekdays.filter((d) => d !== i) })} />
                {w}
              </label>
            ))}
          </div>
        </div>
        <div className="full-col">
          <b>Holidays / leave days</b>
          <div className="wd-row">
            <input type="date" value={holiday} onChange={(e) => setHoliday(e.target.value)} />
            <button className="btn btn-outline btn-sm" onClick={() => { if (holiday && !s.holidays.includes(holiday)) setS({ ...s, holidays: [...s.holidays, holiday].sort() }); setHoliday('') }}>Add</button>
            {s.holidays.map((h) => (
              <span key={h} className="pill">{fmtDate(h)} <button className="x" onClick={() => setS({ ...s, holidays: s.holidays.filter((d) => d !== h) })}>×</button></span>
            ))}
          </div>
        </div>
        <label className="full-col">Notice shown on the booking page (optional)
          <textarea rows={2} value={s.notice} onChange={(e) => setS({ ...s, notice: e.target.value })} placeholder="e.g. ঈদের ছুটিতে ১০–১৫ তারিখ চেম্বার বন্ধ থাকবে" />
        </label>
        <div className="full-col row-gap">
          <button className="btn btn-primary" onClick={save}>Save settings</button>
          <button className="btn btn-ghost" onClick={() => setS({ ...DEFAULT_SETTINGS })}>Reset to pad hours</button>
          {DEMO && <button className="btn btn-ghost" onClick={() => { db.resetDemo(); window.location.reload() }}>Reset demo data</button>}
        </div>
      </div>
      <Toast msg={msg} onDone={() => setMsg('')} />
    </div>
  )
}
