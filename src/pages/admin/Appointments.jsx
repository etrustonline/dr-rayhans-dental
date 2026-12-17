import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { db } from '../../lib/db'
import { CLINIC, SERVICE_LABELS } from '../../lib/clinic'
import { fmtDate, fmtTime, parseYmd, todayYmd, ymd } from '../../lib/slots'
import { waLink } from '../../lib/notify'
import { Icon } from '../../components/Illustrations'
import { Spinner, Toast } from '../../components/ui'

const STATUSES = ['pending', 'confirmed', 'completed', 'no-show', 'cancelled']

export default function Appointments() {
  const nav = useNavigate()
  const [range, setRange] = useState('upcoming')
  const [day, setDay] = useState(todayYmd())
  const [rows, setRows] = useState(null)
  const [msg, setMsg] = useState('')

  const load = useCallback(() => {
    const today = todayYmd()
    const week = new Date(parseYmd(today)); week.setDate(week.getDate() + 6)
    const opts = range === 'day' ? { from: day, to: day }
      : range === 'week' ? { from: today, to: ymd(week) }
      : range === 'past' ? { to: today }
      : { from: today }
    setRows(null)
    db.listAppointments(opts).then((r) => setRows(range === 'past' ? r.reverse() : r))
  }, [range, day])
  useEffect(() => { load() }, [load])

  const setStatus = async (a, status) => {
    await db.updateAppointment(a.id, { status })
    setRows((rs) => rs.map((x) => (x.id === a.id ? { ...x, status } : x)))
  }

  const openPatient = async (a, thenRx) => {
    let pid = a.patient_id
    if (!pid) {
      const existing = await db.findPatientByPhone(a.phone)
      const p = existing || await db.savePatient({ name: a.name, phone: a.phone, email: a.email || '', age: null, sex: '', address: '', blood_group: '', medical_history: '', notes: '' })
      pid = p.id
      await db.updateAppointment(a.id, { patient_id: pid })
      setMsg(existing ? `Linked to ${existing.code}` : `New patient ${p.code} created`)
    }
    nav(thenRx ? `/admin/rx/new?patient=${pid}` : `/admin/patients/${pid}`)
  }

  const reminder = (a) => `আসসালামু আলাইকুম ${a.name},\n${CLINIC.name}-এ আপনার অ্যাপয়েন্টমেন্ট (${a.code}) ${fmtDate(a.appt_date, 'bn')}, ${fmtTime(a.appt_time, 'bn')}।\nঅনুগ্রহ করে ১০ মিনিট আগে আসুন।\n${CLINIC.phones[0]}`

  let lastDate = ''
  return (
    <div>
      <h1 className="admin-h1">Appointments</h1>
      <div className="toolbar">
        {[['upcoming', 'Upcoming'], ['week', 'Next 7 days'], ['day', 'Pick a day'], ['past', 'Past']].map(([k, l]) => (
          <button key={k} className={`pill-btn ${range === k ? 'on' : ''}`} onClick={() => setRange(k)}>{l}</button>
        ))}
        {range === 'day' && <input type="date" value={day} onChange={(e) => setDay(e.target.value)} />}
        <button className="btn btn-ghost btn-sm" onClick={load}>Refresh</button>
      </div>
      {!rows ? <Spinner label="Loading…" /> : rows.length === 0 ? <p className="muted panel">No appointments.</p> : (
        <div className="appt-list">
          {rows.map((a) => {
            const head = a.appt_date !== lastDate ? (lastDate = a.appt_date) : null
            return (
              <div key={a.id}>
                {head && <div className="day-head">{fmtDate(a.appt_date, 'en', { weekday: 'long', day: 'numeric', month: 'long' })}</div>}
                <div className={`appt-row st-${a.status}`}>
                  <div className="appt-time">{fmtTime(a.appt_time)}<small>{a.code}</small></div>
                  <div className="appt-who">
                    <b>{a.name}</b>
                    <small><a href={`tel:${a.phone}`}>{a.phone}</a>{a.email ? ` · ${a.email}` : ''}</small>
                    {(a.service || a.note) && <small className="muted">{[SERVICE_LABELS[a.service] || a.service, a.note].filter(Boolean).join(' — ')}</small>}
                  </div>
                  <select className={`status s-${a.status}`} value={a.status} onChange={(e) => setStatus(a, e.target.value)}>
                    {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                  <div className="appt-actions">
                    <a className="icon-btn wa" title="WhatsApp reminder" href={waLink(a.phone, reminder(a))} target="_blank" rel="noreferrer"><Icon name="wa" size={18} /></a>
                    <button className="icon-btn" title="Open patient" onClick={() => openPatient(a, false)}><Icon name="user" size={18} /></button>
                    <button className="btn btn-primary btn-sm" onClick={() => openPatient(a, true)}><Icon name="rx" size={16} /> Rx</button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
      <Toast msg={msg} onDone={() => setMsg('')} />
    </div>
  )
}
