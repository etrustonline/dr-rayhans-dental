import { useEffect, useState } from 'react'
import { Link, NavLink, Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import { SIcon, ThemeToggle } from '../../site/kit'
import Scan from './Scan'
import { db } from '../../lib/db'
import { DEMO } from '../../lib/config'
import { DEFAULT_SETTINGS, fmtDate, fmtTime, todayYmd } from '../../lib/slots'
import { Icon } from '../../components/Illustrations'
import { LOGO_SRC, Spinner, Toast } from '../../components/ui'
import { SERVICE_LABELS } from '../../lib/clinic'
import Appointments from './Appointments'
import { PatientDetail, Patients } from './Patients'
import { RxEditor, RxList, RxView } from './Rx'
import StoriesAdmin from './StoriesAdmin'
import Medicines from './Medicines'
import Dues, { MoneyPanel } from './Billing'
import Line from './Line'
import { AuditLog, Followups, NewReportsPanel, StaffPanel, WipePanel } from './Extras'
import { RoleContext } from './role'

export default function AdminApp() {
  const [user, setUser] = useState(undefined)
  useEffect(() => {
    // Staff pages never belong in search results.
    const m = document.createElement('meta'); m.name = 'robots'; m.content = 'noindex, nofollow'
    document.head.appendChild(m); document.title = "ক্লিনিক প্যানেল | Dr. Rayhan's Dental"
    return () => m.remove()
  }, [])
  const [recovery, setRecovery] = useState(() => db.isRecoveryLink())
  useEffect(() => { db.currentUser().then(setUser).catch(() => setUser(null)) }, [])
  useEffect(() => db.onPasswordRecovery(() => setRecovery(true)), [])
  if (recovery) {
    return <NewPassword onDone={async () => {
      setRecovery(false)
      if (window.location.hash) window.history.replaceState(null, '', window.location.pathname)
      setUser(await db.currentUser().catch(() => null))
    }} />
  }
  if (user === undefined) return <div className="admin-loading"><Spinner label="লোড হচ্ছে…" /></div>
  if (!user) return <Login onIn={setUser} />
  return <Shell user={user} onOut={async () => { await db.signOut(); setUser(null) }} />
}

function LoginFrame({ title, sub, children, onSubmit }) {
  return (
    <div className="login">
      <form className="login-card auth-card" onSubmit={onSubmit}>
        <img src={LOGO_SRC} alt="" className="login-logo" />
        <h1>{title}</h1>
        <p className="muted">{sub}</p>
        {children}
      </form>
    </div>
  )
}

function PasswordField({ label, value, onChange, autoComplete, autoFocus }) {
  const [show, setShow] = useState(false)
  return (
    <label>{label}
      <span className="pw-wrap">
        <input type={show ? 'text' : 'password'} value={value} onChange={(e) => onChange(e.target.value)} required
          autoComplete={autoComplete} autoFocus={autoFocus} />
        <button type="button" className="pw-toggle" onClick={() => setShow(!show)} aria-pressed={show}>{show ? 'লুকান' : 'দেখুন'}</button>
      </span>
    </label>
  )
}

function Login({ onIn }) {
  const [mode, setMode] = useState('login') // login | forgot | sent
  const [email, setEmail] = useState(DEMO ? 'admin@demo.com' : '')
  const [pw, setPw] = useState(DEMO ? 'demo1234' : '')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const go = (m) => { setErr(''); setMode(m) }
  const submit = async (e) => {
    e.preventDefault(); setErr(''); setBusy(true)
    try {
      if (mode === 'login') { await db.signIn(email, pw); onIn(await db.currentUser()) }
      else { await db.requestPasswordReset(email); setMode('sent') }
    } catch (ex) { setErr(ex.message) } finally { setBusy(false) }
  }
  if (mode === 'sent') {
    return (
      <LoginFrame title="ইমেইল দেখুন" sub="ক্লিনিক প্যানেল · Dr. Rayhan’s Dental" onSubmit={(e) => { e.preventDefault(); go('login') }}>
        <div className="notice ok-notice"><b>{email}</b> ঠিকানায় পাসওয়ার্ড রিসেটের লিংক পাঠানো হয়েছে। ইমেইলের লিংকে ক্লিক করে নতুন পাসওয়ার্ড দিন।</div>
        <p className="muted sm">কয়েক মিনিটে না এলে Spam ফোল্ডার দেখুন।</p>
        <button className="btn btn-primary full">লগইনে ফিরে যান</button>
      </LoginFrame>
    )
  }
  const forgot = mode === 'forgot'
  return (
    <LoginFrame title={forgot ? 'পাসওয়ার্ড রিসেট' : 'স্টাফ লগইন'}
      sub={forgot ? 'আপনার লগইন ইমেইল দিন, রিসেটের লিংক পাঠানো হবে।' : 'ক্লিনিক প্যানেল · Dr. Rayhan’s Dental'} onSubmit={submit}>
      {DEMO && <div className="notice">ডেমো লগইন: <b>admin@demo.com</b> / <b>demo1234</b></div>}
      <label>ইমেইল<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="username" inputMode="email" /></label>
      {!forgot && <PasswordField label="পাসওয়ার্ড" value={pw} onChange={setPw} autoComplete="current-password" />}
      {err && <div className="err" role="alert">{err}</div>}
      <button className="btn btn-primary full" disabled={busy}>{busy ? '…' : forgot ? 'রিসেট লিংক পাঠান' : 'লগইন করুন'}</button>
      {forgot
        ? <button type="button" className="link-btn" onClick={() => go('login')}>← লগইনে ফিরে যান</button>
        : <button type="button" className="link-btn" onClick={() => go('forgot')}>পাসওয়ার্ড ভুলে গেছেন?</button>}
      <Link to="/" className="muted sm center-block">← ওয়েবসাইটে ফিরে যান</Link>
    </LoginFrame>
  )
}

function NewPassword({ onDone }) {
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const submit = async (e) => {
    e.preventDefault(); setErr('')
    if (done) return onDone()
    if (pw.length < 8) return setErr('পাসওয়ার্ড অন্তত ৮ অক্ষরের হতে হবে।')
    if (pw !== pw2) return setErr('দুটো পাসওয়ার্ড মেলেনি।')
    setBusy(true)
    try { await db.setNewPassword(pw); setDone(true) } catch (ex) { setErr(ex.message) } finally { setBusy(false) }
  }
  return (
    <LoginFrame title="নতুন পাসওয়ার্ড" sub="ক্লিনিক প্যানেলের জন্য নতুন পাসওয়ার্ড দিন।" onSubmit={submit}>
      {done ? (
        <div className="notice ok-notice">পাসওয়ার্ড বদলানো হয়েছে। এখন থেকে নতুন পাসওয়ার্ড দিয়ে লগইন করবেন।</div>
      ) : (
        <>
          <PasswordField label="নতুন পাসওয়ার্ড (অন্তত ৮ অক্ষর)" value={pw} onChange={setPw} autoComplete="new-password" autoFocus />
          <PasswordField label="আবার লিখুন" value={pw2} onChange={setPw2} autoComplete="new-password" />
        </>
      )}
      {err && <div className="err" role="alert">{err}</div>}
      <button className="btn btn-primary full" disabled={busy}>{busy ? '…' : done ? 'প্যানেলে যান' : 'পাসওয়ার্ড সেভ করুন'}</button>
    </LoginFrame>
  )
}

function Shell({ user, onOut }) {
  const [open, setOpen] = useState(false)
  const [role, setRole] = useState(null)
  useEffect(() => { db.myRole().then((r) => setRole(r || 'reception')).catch(() => setRole('reception')) }, [])
  const doctor = role === 'doctor'
  const links = [
    ['', 'grid', 'Dashboard'],
    ['line', 'next', 'আজকের লাইন'],
    ['appointments', 'cal', 'Appointments'],
    ['patients', 'user', 'Patients'],
    ['scan', 'qr', 'QR Scan'],
    ['followups', 'phone', 'ফলো-আপ'],
    ['rx', 'rx', 'Prescriptions'],
    ['dues', 'wallet', 'টাকার হিসাব'],
    ...(doctor ? [
      ['medicines', 'pill', 'ওষুধের তালিকা'],
      ['stories', 'image', 'Before / After'],
      ['log', 'info', 'পরিবর্তনের খাতা'],
      ['settings', 'gear', 'Settings'],
    ] : []),
  ]
  if (!role) return <div className="admin-loading"><Spinner label="লোড হচ্ছে…" /></div>
  return (
    <RoleContext.Provider value={role}>
    <div className={`admin ${open ? 'side-open' : ''}`}>
      <aside className="admin-side">
        <Link to="/" className="admin-brand"><img src={LOGO_SRC} alt="" /><span>Dr. Rayhan’s<br /><b>Dental</b></span></Link>
        <nav>
          {links.map(([to, ic, label]) => (
            <NavLink key={to} to={`/admin/${to}`} end={to === ''} onClick={() => setOpen(false)}>
              {ic === 'qr' ? <SIcon name="search" size={18} /> : ic === 'pill' ? <SIcon name="drop" size={18} /> : <Icon name={ic} size={18} />} {label}
            </NavLink>
          ))}
        </nav>
        {doctor && <Link to="/admin/rx/new" className="btn btn-primary full" onClick={() => setOpen(false)}><Icon name="plus" size={18} /> New Prescription</Link>}
        <div className="admin-user">
          <small>{user.email}{!doctor && ' · রিসেপশন'}</small>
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
            <Route path="line" element={<Line />} />
            <Route path="appointments" element={<Appointments />} />
            <Route path="patients" element={<Patients />} />
            <Route path="patients/:id" element={<PatientDetail />} />
            <Route path="scan" element={<Scan />} />
            <Route path="rx" element={<RxList />} />
            {doctor && <Route path="rx/new" element={<RxEditor />} />}
            <Route path="rx/:id" element={<RxView />} />
            {doctor && <Route path="rx/:id/edit" element={<RxEditor />} />}
            <Route path="followups" element={<Followups />} />
            <Route path="dues" element={<Dues />} />
            {doctor && <Route path="stories" element={<StoriesAdmin />} />}
            {doctor && <Route path="medicines" element={<Medicines />} />}
            {doctor && <Route path="log" element={<AuditLog />} />}
            {doctor && <Route path="settings" element={<Settings />} />}
            <Route path="*" element={<Navigate to="/admin" replace />} />
          </Routes>
        </div>
      </div>
    </div>
    </RoleContext.Provider>
  )
}

// How many patients need a follow-up call (shown only when there are some).
function FollowupNudge() {
  const [n, setN] = useState(0)
  useEffect(() => { db.followups(1).then((r) => setN(r.length)).catch(() => {}) }, [])
  if (!n) return null
  return <Link to="/admin/followups" className="line-promo"><Icon name="phone" size={18} /> <span><b>{n} জনকে ফলো-আপ ফোন করতে হবে</b> · পরের ভিজিটের তারিখ এসে গেছে, কিন্তু বুকিং দেননি</span> <Icon name="arrow" size={16} /></Link>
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
      <NewReportsPanel />
      <FollowupNudge />
      <div className="dash-grid">
        <div className="panel">
          <div className="panel-head"><h3>Today</h3><span className="row-gap"><Link to="/admin/line" className="btn btn-primary btn-sm"><Icon name="next" size={15} /> লাইন চালান</Link><Link to="/admin/appointments">All →</Link></span></div>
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
      <MoneyPanel />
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
      <div className="panel meds-link-panel">
        <div><b>ওষুধের তালিকা</b><p className="muted sm">প্রেসক্রিপশনের ওষুধ যোগ, এডিট, পছন্দের ★ আর ডিফল্ট ডোজ।</p></div>
        <Link to="/admin/medicines" className="btn btn-outline btn-sm">খুলুন →</Link>
      </div>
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
        <label className="full-col">Google রিভিউ লিংক (রোগীর পাতায় "রিভিউ দিন" বাটন)
          <input value={s.googleReviewUrl || ''} onChange={(e) => setS({ ...s, googleReviewUrl: e.target.value.trim() })} placeholder="https://g.page/r/…/review" inputMode="url" />
          <small className="muted">Google Business Profile → "Ask for reviews" থেকে লিংক কপি করে এখানে দিন। খালি রাখলে বাটন দেখাবে না।</small>
        </label>
        <label>Clinic WhatsApp (with country code)
          <input value={s.clinicWhatsapp} onChange={(e) => setS({ ...s, clinicWhatsapp: e.target.value.replace(/\D/g, '') })} />
        </label>
        {s.sessions.map((x, i) => (
          <div key={x.key} className="session-edit">
            <label className="check"><input type="checkbox" checked={x.enabled} onChange={(e) => setSession(i, { enabled: e.target.checked })} /> {x.key === 'morning' ? 'Morning session' : 'Evening session'}</label>
            <input type="time" aria-label={`Session ${i + 1} start`} value={x.start} onChange={(e) => setSession(i, { start: e.target.value })} />
            <span>to</span>
            <input type="time" aria-label={`Session ${i + 1} end`} value={x.end} onChange={(e) => setSession(i, { end: e.target.value })} />
          </div>
        ))}
        <div className="full-col">
          <b>কোন চিকিৎসায় কত সময় লাগে</b>
          <p className="muted sm">বেশি সময়ের চিকিৎসা অনলাইনে বুক হলে পরের স্লটগুলোও একসাথে আটকে যাবে, আর রোগীদের আনুমানিক সময় সেই হিসাবে দেখাবে।</p>
          <div className="svc-min-grid">
            {Object.entries(SERVICE_LABELS).map(([k, l]) => {
              const v = s.serviceMinutes?.[k] || s.slotMinutes
              return (
                <label key={k}>{l}
                  <select value={v} onChange={(e) => {
                    const n = Number(e.target.value), m = { ...(s.serviceMinutes || {}) }
                    if (n > s.slotMinutes) m[k] = n; else delete m[k]
                    setS({ ...s, serviceMinutes: m })
                  }}>
                    {[...new Set([s.slotMinutes, s.slotMinutes * 2, s.slotMinutes * 3, s.slotMinutes * 4, v])].sort((x, y) => x - y).map((m) => <option key={m} value={m}>{m} min{m === s.slotMinutes ? ' (১ স্লট)' : ''}</option>)}
                  </select>
                </label>
              )
            })}
          </div>
        </div>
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
            <input type="date" aria-label="Holiday date" value={holiday} onChange={(e) => setHoliday(e.target.value)} />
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
      <div className="panel form-grid"><StaffPanel /></div>
      <div className="panel form-grid danger-zone"><WipePanel /></div>
      <Toast msg={msg} onDone={() => setMsg('')} />
    </div>
  )
}
