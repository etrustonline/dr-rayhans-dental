import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ADVICE_PRESETS, DURATION_OPTIONS, TIMING_OPTIONS, medLabel } from '../../lib/medicines'
import { joinBilingual as joinAdvice, splitBilingual as splitAdvice } from '../../lib/bilingual'
import { CC_PRESETS } from '../../lib/presets'
import { FALLBACK, getCache, loadMedicines, onMedicines, searchList, setCache } from '../../lib/medStore'
import { db } from '../../lib/db'
import { banglishToBangla, hasLatin } from '../../lib/banglish'

const BN = '০১২৩৪৫৬৭৮৯'
const toBn = (s) => String(s).replace(/\d/g, (d) => BN[d])
const fromBn = (s) => String(s).replace(/[০-৯]/g, (d) => String(BN.indexOf(d)))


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

/* Bangla first. Banglish turns into Bangla as you type; AI tidies the line and also writes an English line.
   Presets fill both languages. The English part is kept with the prescription but printed only when
   "ইংরেজিও ছাপুন" is ticked (showEn), so the English box is hidden until then. */
const lines = (t) => t.split('\n').map((x) => x.trim()).filter(Boolean)
export function BilingualBox({ value, onChange, presets = ADVICE_PRESETS, kind = 'advice', showEn = false, placeholder = 'medicine time to time khaben, 7 din por abar asben' }) {
  const [bn, en] = splitAdvice(value || '')
  const [banglish, setBanglish] = useState('')
  const [ai, setAi] = useState('') // '', 'working', 'done', 'off'
  const base = useRef(bn)
  const latest = useRef(value)
  latest.current = value
  const onBanglish = (t) => {
    if (!banglish) base.current = bn
    setBanglish(t)
    const out = banglishToBangla(t)
    onChange(joinAdvice(base.current ? `${base.current}\n${out}` : out, en))
  }
  // When a line is finished: ask AI for natural Bangla + English, and swap it in if nothing changed meanwhile.
  const finish = async () => {
    const raw = banglish.trim()
    setBanglish('')
    if (!raw || !hasLatin(raw)) return
    const draft = banglishToBangla(raw)
    const prevBase = base.current
    setAi('working')
    try {
      const r = await db.banglishAI(raw, draft, kind)
      const [curBn, curEn] = splitAdvice(latest.current || '')
      const expected = prevBase ? `${prevBase}\n${draft}` : draft
      const nextBn = r.bn && curBn === expected ? (prevBase ? `${prevBase}\n${r.bn}` : r.bn) : curBn
      const nextEn = r.en ? (curEn ? `${curEn}\n${r.en}` : r.en) : curEn
      onChange(joinAdvice(nextBn, nextEn)); setAi('done')
    } catch { setAi('off') }
  }
  // A preset is added once; tapping it again takes it out (both languages).
  const has = (p) => lines(bn).includes(p[0])
  const togglePreset = (p) => {
    const [b, e] = p
    if (has(p)) onChange(joinAdvice(lines(bn).filter((x) => x !== b).join('\n'), lines(en).filter((x) => x !== e).join('\n')))
    else onChange(joinAdvice(bn.trim() ? `${bn.trim()}\n${b}` : b, en.trim() ? `${en.trim()}\n${e}` : e))
  }
  return (
    <div className="rxt-advice">
      <label>বাংলিশে লিখুন <span className="rxt-hint">(লিখতে লিখতেই বাংলা হবে; Enter চাপলে AI ঠিক করে দেবে)</span>
        <input value={banglish} onChange={(e) => onBanglish(e.target.value)} onBlur={finish}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); finish() } }}
          placeholder={placeholder} lang="en" />
      </label>
      {ai === 'working' && <div className="rxt-ai">AI বাংলা ঠিক করছে…</div>}
      {ai === 'done' && <div className="rxt-ai ok">AI ঠিক করেছে। মিলিয়ে দেখুন, দরকার হলে নিচে বদলান।</div>}
      <div className={showEn ? 'rxt-two' : ''}>
        <label>বাংলা (প্রেসক্রিপশনে ছাপা হবে)<textarea rows={3} value={bn} onChange={(e) => onChange(joinAdvice(e.target.value, en))} /></label>
        {showEn && <label>English (বাংলার নিচে ছোট করে ছাপা হবে)<textarea rows={3} value={en} onChange={(e) => onChange(joinAdvice(bn, e.target.value))} placeholder="English line under the Bangla" lang="en" /></label>}
      </div>
      <MoreChips items={presets} isOn={has} onToggle={togglePreset} label={(p) => p[0]} title={(p) => (has(p) ? 'আবার চাপলে সরে যাবে' : p[1])} />
    </div>
  )
}
export const AdviceBox = (props) => <BilingualBox {...props} />

/* ---------- Chief complaint: numbered list, voice recording, Banglish add ---------- */
const stripNo = (l) => l.replace(/^\s*([0-9০-৯]+)[.)।]\s*/, '').trim()
export const complaintItems = (text = '') => text.split('\n').map(stripNo).filter(Boolean)
export const numbered = (items) => items.map((t, i) => `${i + 1}. ${t}`).join('\n')
const mergeItems = (a, b) => {
  const seen = new Set(a.map((x) => x.toLowerCase()))
  return [...a, ...b.filter((x) => { const k = x.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true })]
}

function pickMime() {
  const opts = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus']
  return opts.find((m) => window.MediaRecorder?.isTypeSupported?.(m)) || ''
}

const MAX_SEC = 600
export function ComplaintBox({ value, onChange }) {
  const items = complaintItems(value)
  const latest = useRef(value)
  latest.current = value
  const [mode, setMode] = useState('bn') // bn: Banglish -> Bangla, en: keep English
  const [draft, setDraft] = useState('')
  const [consent, setConsent] = useState(() => sessionStorage.getItem('drd_rec_consent') === '1')
  const [rec, setRec] = useState(null) // { started }
  const [sec, setSec] = useState(0)
  const [state, setState] = useState('') // '', 'working', 'done', error text
  const [heard, setHeard] = useState('')
  const [suggest, setSuggest] = useState([]) // what AI heard, waiting for the doctor's tick
  const mr = useRef(null)
  const chunks = useRef([])
  const timer = useRef(null)

  const shown = mode === 'bn' && draft ? banglishToBangla(draft) : draft
  const add = async () => {
    const t = shown.trim()
    if (!t) return
    const raw = draft.trim()
    onChange(numbered([...items, t])); setDraft('')
    if (mode !== 'bn' || !hasLatin(raw)) return
    try {
      const r = await db.banglishAI(raw, t, 'complaint')
      const cur = complaintItems(latest.current)
      const i = cur.lastIndexOf(t)
      if (r.bn && i >= 0) onChange(numbered(cur.map((x, j) => (j === i ? r.bn : x))))
    } catch { /* keep the word-list version */ }
  }
  const remove = (i) => onChange(numbered(items.filter((_, j) => j !== i)))

  const stop = () => { if (mr.current && mr.current.state !== 'inactive') mr.current.stop() }
  useEffect(() => () => { clearInterval(timer.current); stop() }, [])

  const start = async () => {
    setState(''); setHeard('')
    let stream
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }) }
    catch { setState('মাইক্রোফোন চালু করা যায়নি। ব্রাউজারে এই সাইটকে মাইক ব্যবহারের অনুমতি দিন।'); return }
    const mime = pickMime()
    const r = new MediaRecorder(stream, mime ? { mimeType: mime, audioBitsPerSecond: 32000 } : undefined)
    chunks.current = []
    r.ondataavailable = (e) => e.data.size && chunks.current.push(e.data)
    r.onstop = async () => {
      clearInterval(timer.current); setRec(null)
      stream.getTracks().forEach((t) => t.stop())
      const blob = new Blob(chunks.current, { type: (r.mimeType || mime || 'audio/webm').split(';')[0] })
      if (blob.size < 2000) { setState('রেকর্ডিং খুব ছোট ছিল, আবার চেষ্টা করুন।'); return }
      setState('working')
      try {
        const res = await db.extractComplaints(blob)
        const got = (res.problems || []).map((x) => String(x).trim()).filter(Boolean)
        if (!got.length) { setState('কথা থেকে কোনো সমস্যা পাওয়া যায়নি। নিজে লিখে যোগ করুন।'); return }
        setSuggest(got.filter((x) => !complaintItems(latest.current).includes(x)))
        setHeard(res.transcript || ''); setState('done')
      } catch (e) { setState(e.message === 'NOT_CONFIGURED' ? 'AI সার্ভিস এখনো সেটআপ হয়নি (Gemini চাবি বসানো বাকি)।' : `সমস্যা বের করা যায়নি: ${e.message}`) }
    }
    mr.current = r; r.start(1000)
    setRec({ started: Date.now() }); setSec(0)
    timer.current = setInterval(() => setSec((s) => { if (s + 1 >= MAX_SEC) stop(); return s + 1 }), 1000)
  }

  const mmss = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`
  return (
    <div className="cc-box">
      <div className="cc-head">
        <span className="cc-title">C/C — রোগীর প্রধান সমস্যা</span>
        {!rec ? (
          <button type="button" className="btn btn-primary btn-sm cc-rec" disabled={!consent || state === 'working'} onClick={start}>
            <span className="rec-dot" /> {state === 'working' ? 'AI সমস্যা খুঁজছে…' : 'রোগীর কথা রেকর্ড করুন'}
          </button>
        ) : (
          <button type="button" className="btn btn-sm cc-stop" onClick={stop}><span className="rec-dot live" /> থামান · {toBn(mmss)}</button>
        )}
      </div>
      {!consent && (
        <label className="cc-consent"><input type="checkbox" onChange={(e) => { setConsent(e.target.checked); if (e.target.checked) sessionStorage.setItem('drd_rec_consent', '1') }} />
          রেকর্ড করার আগে রোগীকে জানিয়ে অনুমতি নিয়েছি। (অডিও সংরক্ষণ হয় না, শুধু সমস্যার তালিকা থাকে।)</label>
      )}
      {state && state !== 'working' && state !== 'done' && <div className="err sm">{state}</div>}
      {suggest.length > 0 && <TickList title="AI রোগীর কথা শুনে যা পেয়েছে" lines={suggest}
        onAdd={(picked) => { onChange(numbered(mergeItems(complaintItems(latest.current), picked))); setSuggest([]); setState('') }}
        onClose={() => { setSuggest([]); setState('') }} />}

      <MoreChips items={CC_PRESETS} isOn={(p) => items.includes(p)} limit={10}
        onToggle={(p) => onChange(numbered(items.includes(p) ? items.filter((x) => x !== p) : [...items, p]))} />
      {items.length > 0 ? (
        <ol className="cc-list">
          {items.map((t, i) => (
            <li key={i}><span className="cc-n">{toBn(i + 1)}.</span>
              <input value={t} onChange={(e) => onChange(numbered(items.map((x, j) => (j === i ? e.target.value : x))))} />
              <button type="button" className="icon-btn" aria-label="মুছুন" onClick={() => remove(i)}>×</button></li>
          ))}
        </ol>
      ) : <p className="muted sm cc-empty">এখনো কোনো সমস্যা লেখা হয়নি। রেকর্ড করুন বা নিচে লিখুন।</p>}

      <div className="cc-add">
        <div className="cc-mode" role="group" aria-label="লেখার ভাষা">
          <button type="button" className={mode === 'bn' ? 'on' : ''} onClick={() => setMode('bn')}>বাংলা</button>
          <button type="button" className={mode === 'en' ? 'on' : ''} onClick={() => setMode('en')}>English</button>
        </div>
        <input value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add() } }}
          placeholder={mode === 'bn' ? 'Banglish e likhun: nicher dat e betha 3 din dhore' : 'e.g. Pain in lower left molar for 3 days'} lang="en" />
        <button type="button" className="btn btn-outline btn-sm" onClick={add}>+ যোগ</button>
      </div>
      {mode === 'bn' && draft && <div className="cc-preview">{shown}</div>}
      {heard && <details className="cc-heard"><summary>রোগী যা বলেছেন (AI লেখা)</summary><p>{heard}</p></details>}
    </div>
  )
}

/* ---------- Shared: AI suggestions with a tick, and typing one line in Banglish ---------- */
// AI-suggested lines. Nothing is used until the doctor ticks it; only ticked lines are added.
export function TickList({ title, lines, onAdd, onClose }) {
  const [on, setOn] = useState(() => lines.map(() => false))
  useEffect(() => { setOn(lines.map(() => false)) }, [lines])
  const picked = lines.filter((_, i) => on[i])
  return (
    <div className="tick-list">
      <div className="tick-head"><b>{title}</b><small>ঠিক লাইনগুলোতে টিক দিন, শুধু সেগুলোই যোগ হবে। পরে বদলাতেও পারবেন।</small></div>
      <ul>
        {lines.map((l, i) => (
          <li key={i}><label><input type="checkbox" checked={!!on[i]} onChange={(e) => setOn((o) => o.map((x, j) => (j === i ? e.target.checked : x)))} /><span>{l}</span></label></li>
        ))}
      </ul>
      <div className="row-gap">
        <button type="button" className="btn btn-primary btn-sm" disabled={!picked.length} onClick={() => onAdd(picked)}>✓ টিক দেওয়া {toBn(picked.length)}টা যোগ করুন</button>
        {lines.length > 1 && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOn(lines.map(() => true))}>সবগুলোতে টিক</button>}
        {onClose && <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>বাদ দিন</button>}
      </div>
    </div>
  )
}

// The doctor's own line. Banglish shows as Bangla while typing; on Enter (or + যোগ) AI reads what
// the doctor meant and writes it as proper Bangla. Without AI, the word-list Bangla is used.
export function BanglishLine({ onAdd, kind = 'note', placeholder = 'Banglish e likhun' }) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const shown = text ? banglishToBangla(text) : ''
  const add = async () => {
    const raw = text.trim()
    if (!raw || busy) return
    let out = banglishToBangla(raw)
    if (hasLatin(raw)) {
      setBusy(true)
      try { const r = await db.banglishAI(raw, out, kind); if (r?.bn) out = r.bn } catch { /* keep the word-list version */ }
      setBusy(false)
    }
    setText(''); onAdd(out.trim())
  }
  return (
    <div className="bl-line">
      <div className="cc-add">
        <input value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add() } }} placeholder={placeholder} lang="en" disabled={busy} />
        <button type="button" className="btn btn-outline btn-sm" onClick={add} disabled={busy || !text.trim()}>{busy ? 'AI ঠিক করছে…' : '+ যোগ'}</button>
      </div>
      {text && <div className="cc-preview">{shown}</div>}
    </div>
  )
}

/* ---------- One-tap chips: first few shown, the rest behind "আরও" ---------- */
export function MoreChips({ items, isOn, onToggle, label = (x) => x, title, limit = 12 }) {
  const [all, setAll] = useState(false)
  // Chips already chosen always stay visible, even when they are in the hidden part.
  const shown = all ? items : items.filter((x, i) => i < limit || isOn(x))
  return (
    <div className="rxt-presets">
      {shown.map((x) => <button key={label(x)} type="button" aria-pressed={isOn(x)} className={isOn(x) ? 'on' : ''} title={title?.(x)} onClick={() => onToggle(x)}>{isOn(x) ? '✓' : '+'} {label(x)}</button>)}
      {items.length > limit && <button type="button" className="more" onClick={() => setAll(!all)}>{all ? 'কম দেখুন' : `আরও ${toBn(items.length - limit)}টা…`}</button>}
    </div>
  )
}

// Lines of a plain text field as one-tap chips (O/E, P/M/H, treatment plan).
export function LineChips({ presets, value, onChange, limit = 12 }) {
  const lines = String(value || '').split('\n').map((x) => x.trim()).filter(Boolean)
  const on = (p) => lines.includes(p)
  return <MoreChips items={presets} limit={limit} isOn={on} onToggle={(p) => onChange((on(p) ? lines.filter((x) => x !== p) : [...lines, p]).join('\n'))} />
}
