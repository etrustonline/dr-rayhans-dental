import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import Avro from '../../vendor/avro-phonetic'
import { ADVICE_PRESETS, DURATION_OPTIONS, TIMING_OPTIONS, medLabel } from '../../lib/medicines'
import { FALLBACK, getCache, loadMedicines, onMedicines, searchList, setCache } from '../../lib/medStore'
import { db } from '../../lib/db'

const BN = '০১২৩৪৫৬৭৮৯'
const toBn = (s) => String(s).replace(/\d/g, (d) => BN[d])
const fromBn = (s) => String(s).replace(/[০-৯]/g, (d) => String(BN.indexOf(d)))

// Advice is stored as "বাংলা\n[EN] English" so the sheet can print both lines.
export const EN_MARK = '\n[EN] '
export function splitAdvice(advice = '') {
  const i = advice.indexOf(EN_MARK)
  return i < 0 ? [advice, ''] : [advice.slice(0, i), advice.slice(i + EN_MARK.length)]
}
export const joinAdvice = (bn, en) => (en.trim() ? `${bn}${EN_MARK}${en}` : bn)

/* Search the medicine list and add with one click */
export function MedicineSearch({ onAdd }) {
  const [q, setQ] = useState('')
  const [list, setList] = useState(() => getCache() || FALLBACK)
  const [active, setActive] = useState(0)
  const [state, setState] = useState(getCache() ? 'ready' : 'loading')
  useEffect(() => {
    const off = onMedicines((rows) => rows && setList(rows))
    loadMedicines().then((rows) => { setList(rows); setState('ready') }).catch(() => setState('offline'))
    return off
  }, [])
  const res = useMemo(() => searchList(list, q), [list, q])
  const add = (m) => { onAdd(medLabel(m), { dose: m.dose || '', timing: m.timing || '', duration: m.duration || '' }); setQ(''); setActive(0) }
  const saveCustom = async () => {
    const name = q.trim()
    if (!name) return
    onAdd(name, {}); setQ('')
    try { const row = await db.saveMedicine({ brand: name, source: 'custom' }); setCache([row, ...(getCache() || [])]) } catch { /* kept on this prescription only */ }
  }
  const key = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, res.length - 1)) }
    if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)) }
    if (e.key === 'Enter') { e.preventDefault(); if (res[active]) add(res[active]); else if (q.trim().length > 1) saveCustom() }
    if (e.key === 'Escape') setQ('')
  }
  return (
    <div className="rxt-search">
      <input value={q} onChange={(e) => { setQ(e.target.value); setActive(0) }} onKeyDown={key} role="combobox" aria-expanded={res.length > 0}
        aria-controls="rxt-results" placeholder="ওষুধ খুঁজুন — ব্র্যান্ড, জেনেরিক বা কোম্পানি (napa, amoxi, square…)" />
      {q.trim().length > 1 && (
        <div id="rxt-results" role="listbox" className="rxt-results">
          {res.map((m, i) => (
            <button key={(m.id || medLabel(m)) + i} type="button" role="option" aria-selected={i === active} className={i === active ? 'on' : ''} onMouseEnter={() => setActive(i)} onClick={() => add(m)}>
              <span><b>{m.favorite ? '★ ' : ''}{m.form} {m.brand || m.generic} {m.strength}</b>
              <small>{[m.brand ? m.generic : '', m.company, m.dose ? `ডোজ ${m.dose}` : ''].filter(Boolean).join(' · ')}</small></span>
              <em>+ যোগ</em>
            </button>
          ))}
          <button type="button" className="rxt-new" onClick={saveCustom}>+ “{q.trim()}” নতুন ওষুধ হিসেবে যোগ ও সেভ করুন</button>
        </div>
      )}
      <p className="rxt-note">
        {state === 'loading' ? 'ওষুধের তালিকা লোড হচ্ছে…' : state === 'offline' ? 'পুরো তালিকা লোড হয়নি — ছোট তালিকা থেকে খুঁজছে।' : `${toBn(list.filter((m) => !m.hidden).length)}টি ওষুধ থেকে খুঁজছে · `}
        {state === 'ready' && <Link to="/admin/medicines" className="rxt-manage">তালিকা সাজান</Link>}
      </p>
    </div>
  )
}

/* Morning + noon + night, tap to change 0 → 1 → ½ → 2 */
const CYCLE = ['0', '1', '½', '2']
function parseDose(d) {
  const parts = fromBn(d || '').split('+').map((x) => x.trim())
  if (parts.length === 3 && parts.every((p) => CYCLE.includes(p))) return parts
  return null
}

export function DoseControl({ value, onChange }) {
  const parts = parseDose(value) || ['0', '0', '0']
  const custom = value && !parseDose(value)
  const set = (i) => {
    const next = parts.slice()
    next[i] = CYCLE[(CYCLE.indexOf(next[i]) + 1) % CYCLE.length]
    onChange(toBn(next.join('+')))
  }
  const labels = ['সকাল', 'দুপুর', 'রাত']
  return (
    <div className="rxt-dose" role="group" aria-label="ডোজ: সকাল দুপুর রাত">
      {labels.map((l, i) => (
        <span key={l} className="rxt-dose-part">
          {i > 0 && <i aria-hidden="true">+</i>}
          <button type="button" onClick={() => set(i)} aria-label={`${l}: ${parts[i]}`} className={custom ? 'dim' : parts[i] !== '0' ? 'on' : ''}>
            <small>{l}</small><b>{toBn(parts[i])}</b>
          </button>
        </span>
      ))}
      <input value={custom ? value : ''} onChange={(e) => onChange(e.target.value)} placeholder="অন্য ডোজ" aria-label="অন্য ডোজ লিখুন" />
    </div>
  )
}

export function Choice({ value, options, onChange, label }) {
  return (
    <select className="rxt-choice" aria-label={label} value={value || ''} onChange={(e) => onChange(e.target.value)}>
      <option value="">{label}</option>
      {options.map((o) => (Array.isArray(o) ? <option key={o[0]} value={o[0]}>{o[0]}</option> : <option key={o} value={o}>{o}</option>))}
    </select>
  )
}
export const TIMINGS = TIMING_OPTIONS
export const DURATIONS = DURATION_OPTIONS

/* Banglish → Bangla as you type, with an English line under it */
export function AdviceBox({ value, onChange }) {
  const [bn, en] = splitAdvice(value || '')
  const [banglish, setBanglish] = useState('')
  const base = useRef(bn)
  const onBanglish = (t) => {
    if (!banglish) base.current = bn
    setBanglish(t)
    const out = Avro.parse(t)
    onChange(joinAdvice(base.current ? `${base.current}\n${out}` : out, en))
  }
  const addPreset = ([b, e]) => onChange(joinAdvice(bn ? `${bn}\n${b}` : b, en ? `${en}\n${e}` : e))
  return (
    <div className="rxt-advice">
      <label>বাংলিশে লিখুন <span className="rxt-hint">(লিখতে লিখতেই বাংলা হয়ে যাবে)</span>
        <input value={banglish} onChange={(e) => onBanglish(e.target.value)} onBlur={() => setBanglish('')} placeholder="khabar por khaben, 7 din por abar dekhaben" lang="en" />
      </label>
      <div className="rxt-two">
        <label>বাংলা<textarea rows={3} value={bn} onChange={(e) => onChange(joinAdvice(e.target.value, en))} /></label>
        <label>English<textarea rows={3} value={en} onChange={(e) => onChange(joinAdvice(bn, e.target.value))} placeholder="English line under the Bangla (optional)" lang="en" /></label>
      </div>
      <div className="rxt-presets">{ADVICE_PRESETS.map((p) => <button key={p[0]} type="button" onClick={() => addPreset(p)} title={p[1]}>+ {p[0]}</button>)}</div>
    </div>
  )
}
