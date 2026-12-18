import { useEffect, useMemo, useState } from 'react'
import { db } from '../../lib/db'
import { loadMedicines, setCache } from '../../lib/medStore'
import { medLabel } from '../../lib/medicines'
import { Icon } from '../../components/Illustrations'
import { Spinner, Toast } from '../../components/ui'
import { Choice, DoseControl, DURATIONS, TIMINGS } from './RxTools'

const BN = '০১২৩৪৫৬৭৮৯'
const toBn = (s) => String(s).replace(/\d/g, (d) => BN[d])
const FORMS = ['Tab.', 'Tab. (ER)', 'Tab. (SR)', 'Tab. (DT)', 'Cap.', 'Cap. (SR)', 'Cap. (ER)', 'Susp.', 'Syrup', 'Drops', 'Mouthwash', 'Oral Gel', 'Oral Paste', 'Toothpaste', 'Cream', 'Inj.', '']
const EMPTY = { form: 'Tab.', brand: '', strength: '', generic: '', company: '', dose: '', timing: '', duration: '', favorite: false, hidden: false }
const PAGE = 60

// Excel/Sheets rows come tab-separated; typed lists usually use commas.
function parseBulk(text) {
  return text.split('\n').map((line) => line.trim()).filter(Boolean).map((line) => {
    const c = (line.includes('\t') ? line.split('\t') : line.split(',')).map((x) => x.trim())
    const [brand = '', strength = '', form = '', generic = '', company = ''] = c
    const f = FORMS.find((x) => x && x.toLowerCase().replace(/[^a-z]/g, '') === form.toLowerCase().replace(/[^a-z]/g, '')) || form
    return { brand, strength, form: f, generic, company, source: 'custom' }
  }).filter((r) => r.brand || r.generic)
}

export default function Medicines() {
  const [list, setList] = useState(null)
  const [err, setErr] = useState('')
  const [q, setQ] = useState('')
  const [company, setCompany] = useState('')
  const [view, setView] = useState('all') // all | fav | custom | hidden
  const [limit, setLimit] = useState(PAGE)
  const [edit, setEdit] = useState(null)
  const [bulk, setBulk] = useState(false)
  const [msg, setMsg] = useState('')

  useEffect(() => { loadMedicines(true).then(setList).catch((e) => setErr(e.message)) }, [])
  const update = (rows) => { setList(rows); setCache(rows) }

  const companies = useMemo(() => [...new Set((list || []).map((m) => m.company).filter(Boolean))].sort(), [list])
  const generics = useMemo(() => [...new Set((list || []).map((m) => m.generic).filter(Boolean))].sort(), [list])
  const shown = useMemo(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean)
    return (list || []).filter((m) => {
      if (view === 'fav' && !m.favorite) return false
      if (view === 'custom' && m.source !== 'custom') return false
      if (view === 'hidden' ? !m.hidden : m.hidden) return false
      if (company && m.company !== company) return false
      const hay = `${m.brand} ${m.generic} ${m.company} ${m.form} ${m.strength}`.toLowerCase()
      return words.every((w) => hay.includes(w))
    }).sort((a, b) => (b.favorite - a.favorite) || (a.brand || a.generic).localeCompare(b.brand || b.generic))
  }, [list, q, company, view])

  const patch = async (m, change) => {
    try {
      const row = await db.saveMedicine({ ...m, ...change })
      update(list.map((x) => (x.id === m.id ? { ...x, ...row } : x)))
    } catch (e) { setMsg(e.message) }
  }
  const remove = async (m) => {
    if (!window.confirm(`"${medLabel(m)}" তালিকা থেকে মুছে ফেলবেন? এটা ফেরানো যাবে না। শুধু সরিয়ে রাখতে চাইলে "লুকান" ব্যবহার করুন।`)) return
    try { await db.deleteMedicine(m.id); update(list.filter((x) => x.id !== m.id)); setMsg('মুছে ফেলা হয়েছে') } catch (e) { setMsg(e.message) }
  }
  const saved = (row, isNew) => {
    update(isNew ? [row, ...list] : list.map((x) => (x.id === row.id ? row : x)))
    setEdit(null); setMsg(isNew ? 'নতুন ওষুধ যোগ হয়েছে' : 'সেভ হয়েছে')
  }
  const bulkAdded = (rows) => { update([...rows, ...list]); setBulk(false); setMsg(`${toBn(rows.length)}টি ওষুধ যোগ হয়েছে`) }

  if (err) return <div className="panel"><div className="err">{err}</div></div>
  if (!list) return <div className="panel"><Spinner label="ওষুধের তালিকা লোড হচ্ছে… (প্রথমবার পুরো তালিকা সেভ হতে একটু সময় লাগতে পারে)" /></div>

  const counts = { all: list.filter((m) => !m.hidden).length, fav: list.filter((m) => m.favorite).length, custom: list.filter((m) => m.source === 'custom').length, hidden: list.filter((m) => m.hidden).length }
  return (
    <div className="meds-page">
      <div className="meds-head">
        <div>
          <h1 className="admin-h1">ওষুধের তালিকা</h1>
          <p className="muted sm">প্রেসক্রিপশনের ওষুধ খোঁজা এই তালিকা থেকে হয়। ★ দেওয়া ওষুধ খোঁজার সময় সবার উপরে আসে। ডিফল্ট ডোজ দিলে প্রেসক্রিপশনে যোগ করলেই সেটা বসে যায়।</p>
        </div>
        <div className="row-gap">
          <button className="btn btn-outline btn-sm" onClick={() => setBulk(true)}><Icon name="plus" size={16} /> লিস্ট পেস্ট করে যোগ</button>
          <button className="btn btn-primary btn-sm" onClick={() => setEdit({ ...EMPTY })}><Icon name="plus" size={16} /> নতুন ওষুধ</button>
        </div>
      </div>

      <div className="panel">
        <div className="meds-filters">
          <input type="search" value={q} onChange={(e) => { setQ(e.target.value); setLimit(PAGE) }} placeholder="খুঁজুন — ব্র্যান্ড, জেনেরিক বা কোম্পানি (যেমন: napa, cefixime, square)" aria-label="ওষুধ খুঁজুন" />
          <select value={company} onChange={(e) => { setCompany(e.target.value); setLimit(PAGE) }} aria-label="কোম্পানি">
            <option value="">সব কোম্পানি ({toBn(companies.length)})</option>
            {companies.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div className="meds-tabs" role="tablist">
          {[['all', 'সব'], ['fav', '★ পছন্দের'], ['custom', 'নিজের যোগ করা'], ['hidden', 'লুকানো']].map(([k, label]) => (
            <button key={k} role="tab" aria-selected={view === k} className={`pill-btn ${view === k ? 'on' : ''}`} onClick={() => { setView(k); setLimit(PAGE) }}>
              {label} <span className="meds-count">{toBn(counts[k])}</span>
            </button>
          ))}
        </div>
        <p className="muted sm">{toBn(shown.length)}টি ওষুধ পাওয়া গেছে</p>

        <div className="meds-list">
          {shown.slice(0, limit).map((m) => (
            <div key={m.id} className={`meds-row ${m.hidden ? 'is-hidden' : ''}`}>
              <button className={`meds-star ${m.favorite ? 'on' : ''}`} onClick={() => patch(m, { favorite: !m.favorite })} aria-pressed={m.favorite} aria-label={m.favorite ? 'পছন্দের তালিকা থেকে সরান' : 'পছন্দের তালিকায় রাখুন'}>{m.favorite ? '★' : '☆'}</button>
              <div className="meds-main">
                <b>{m.form} {m.brand || m.generic} {m.strength}</b>
                <small>{[m.brand ? m.generic : '', m.company, m.source === 'custom' ? 'নিজের যোগ করা' : ''].filter(Boolean).join(' · ')}</small>
                {(m.dose || m.timing || m.duration) && <span className="meds-dose">ডিফল্ট: {[m.dose, m.timing, m.duration].filter(Boolean).join(' · ')}</span>}
              </div>
              <div className="meds-actions">
                <button className="btn btn-ghost btn-sm" onClick={() => setEdit(m)}>এডিট</button>
                <button className="btn btn-ghost btn-sm" onClick={() => patch(m, { hidden: !m.hidden })}>{m.hidden ? 'দেখান' : 'লুকান'}</button>
                <button className="icon-btn" onClick={() => remove(m)} aria-label="মুছে ফেলুন"><Icon name="trash" size={16} /></button>
              </div>
            </div>
          ))}
          {!shown.length && <p className="muted center-block">কিছু পাওয়া যায়নি। উপরের "নতুন ওষুধ" দিয়ে যোগ করুন।</p>}
        </div>
        {shown.length > limit && <button className="btn btn-outline btn-sm meds-more" onClick={() => setLimit(limit + PAGE)}>আরও দেখুন ({toBn(shown.length - limit)}টি বাকি)</button>}
        <p className="muted sm meds-src">শুরুর তালিকা MedEx (medex.com.bd) থেকে নেওয়া — ব্যবহারের আগে ব্র্যান্ড ও শক্তি মিলিয়ে নিন।</p>
      </div>

      {edit && <EditMedicine m={edit} generics={generics} companies={companies} onClose={() => setEdit(null)} onSaved={saved} />}
      {bulk && <BulkAdd onClose={() => setBulk(false)} onAdded={bulkAdded} />}
      <Toast msg={msg} onDone={() => setMsg('')} />
    </div>
  )
}

function Modal({ title, onClose, children }) {
  return (
    <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title}>
        <div className="panel-head"><h3>{title}</h3><button className="icon-btn" onClick={onClose} aria-label="বন্ধ করুন"><Icon name="x" /></button></div>
        {children}
      </div>
    </div>
  )
}

function EditMedicine({ m, generics, companies, onClose, onSaved }) {
  const [f, setF] = useState(m)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const save = async (e) => {
    e.preventDefault()
    if (!f.brand.trim() && !f.generic.trim()) return setErr('ব্র্যান্ড বা জেনেরিক নাম দিন।')
    setBusy(true); setErr('')
    try { onSaved(await db.saveMedicine({ ...f, brand: f.brand.trim(), generic: f.generic.trim() }), !m.id) } catch (ex) { setErr(ex.message) } finally { setBusy(false) }
  }
  return (
    <Modal title={m.id ? 'ওষুধ এডিট করুন' : 'নতুন ওষুধ যোগ করুন'} onClose={onClose}>
      <form className="form-grid meds-form" onSubmit={save}>
        <label>ধরন<select value={f.form} onChange={set('form')}>{FORMS.map((x) => <option key={x} value={x}>{x || '—'}</option>)}</select></label>
        <label>ব্র্যান্ডের নাম<input value={f.brand} onChange={set('brand')} placeholder="যেমন: Napa" autoFocus /></label>
        <label>শক্তি<input value={f.strength} onChange={set('strength')} placeholder="যেমন: 500 mg" /></label>
        <label>কোম্পানি<input value={f.company} onChange={set('company')} list="meds-companies" placeholder="যেমন: Beximco" /></label>
        <label className="span2">জেনেরিক<input value={f.generic} onChange={set('generic')} list="meds-generics" placeholder="যেমন: Paracetamol" /></label>
        <label className="span2 check"><input type="checkbox" checked={!!f.favorite} onChange={(e) => setF({ ...f, favorite: e.target.checked })} /> ★ পছন্দের ওষুধ (খোঁজায় সবার উপরে)</label>
        <div className="full-col meds-defaults">
          <span className="meds-label">ডিফল্ট ডোজ (ঐচ্ছিক) — প্রেসক্রিপশনে যোগ করলেই বসে যাবে</span>
          <div className="med-row rxt-med">
            <DoseControl value={f.dose} onChange={(v) => setF({ ...f, dose: v })} />
            <Choice label="কখন" value={f.timing} options={TIMINGS} onChange={(v) => setF({ ...f, timing: v })} />
            <Choice label="কত দিন" value={f.duration} options={DURATIONS} onChange={(v) => setF({ ...f, duration: v })} />
          </div>
        </div>
        <datalist id="meds-generics">{generics.map((g) => <option key={g} value={g} />)}</datalist>
        <datalist id="meds-companies">{companies.map((c) => <option key={c} value={c} />)}</datalist>
        {err && <div className="err full-col">{err}</div>}
        <div className="full-col row-gap">
          <button className="btn btn-primary" disabled={busy}>{busy ? '…' : 'সেভ করুন'}</button>
          <button type="button" className="btn btn-ghost" onClick={onClose}>বাতিল</button>
        </div>
      </form>
    </Modal>
  )
}

function BulkAdd({ onClose, onAdded }) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const rows = useMemo(() => parseBulk(text), [text])
  const add = async () => {
    setBusy(true); setErr('')
    try { onAdded(await db.addMedicines(rows)) } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }
  return (
    <Modal title="লিস্ট পেস্ট করে একসাথে যোগ" onClose={onClose}>
      <p className="muted sm">প্রতি লাইনে একটি ওষুধ, এই ক্রমে: <b>ব্র্যান্ড, শক্তি, ধরন, জেনেরিক, কোম্পানি</b>। Excel থেকে কলামগুলো এই ক্রমে সাজিয়ে কপি করে সরাসরি পেস্ট করতে পারেন।</p>
      <textarea className="meds-bulk" rows={8} value={text} onChange={(e) => setText(e.target.value)} placeholder={'Napa, 500 mg, Tab, Paracetamol, Beximco\nCefotil, 500 mg, Tab, Cefuroxime, Square'} />
      {rows.length > 0 && (
        <div className="meds-preview">
          <b>{toBn(rows.length)}টি ওষুধ যোগ হবে:</b>
          <ul>{rows.slice(0, 6).map((r, i) => <li key={i}>{r.form} {r.brand || r.generic} {r.strength}{r.generic && r.brand ? ` (${r.generic})` : ''}{r.company ? ` — ${r.company}` : ''}</li>)}</ul>
          {rows.length > 6 && <small className="muted">…আরও {toBn(rows.length - 6)}টি</small>}
        </div>
      )}
      {err && <div className="err">{err}</div>}
      <div className="row-gap">
        <button className="btn btn-primary" disabled={!rows.length || busy} onClick={add}>{busy ? '…' : `${toBn(rows.length)}টি যোগ করুন`}</button>
        <button className="btn btn-ghost" onClick={onClose}>বাতিল</button>
      </div>
    </Modal>
  )
}
