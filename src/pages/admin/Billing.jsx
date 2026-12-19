import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { db } from '../../lib/db'
import { SERVICE_LABELS } from '../../lib/clinic'
import { fmtDate, todayYmd } from '../../lib/slots'
import { waLink } from '../../lib/notify'
import { buildSchedule, methodLabel, METHODS, num, ordinal, patientSummary, summarizeBill, taka, toBnNum } from '../../lib/billing'
import { Spinner, Toast } from '../../components/ui'
import { Icon } from '../../components/Illustrations'
import { Modal } from './Patients'
import { useRole } from './role'

const dateBn = (d) => (d ? fmtDate(d, 'bn', { day: 'numeric', month: 'short', year: 'numeric' }) : '')
const instWhen = (it) => it.due_date ? dateBn(it.due_date) : it.due_label || 'পরের ভিজিটে'
const STATUS = { paid: ['পরিশোধিত', 'b-paid'], partial: ['আংশিক', 'b-partial'], overdue: ['মেয়াদ পেরিয়েছে', 'b-over'], due: ['বাকি', 'b-due'] }

/* Small "বাকি ৳…" pill for the prescription editor and lists. */
export function DueBadge({ patientId }) {
  const [s, setS] = useState(null)
  useEffect(() => {
    if (!patientId) return
    db.listBilling(patientId).then(({ bills, payments }) => setS(patientSummary(bills, payments, todayYmd()))).catch(() => setS(null))
  }, [patientId])
  if (!s || s.due <= 0) return null
  return <Link to={`/admin/patients/${patientId}#billing`} className={`due-pill ${s.overdue > 0 ? 'over' : ''}`} title="রোগীর হিসাব দেখুন">বাকি {taka(s.due)}</Link>
}

/* Billing panel on the patient page. */
export function PatientBilling({ patient, suggestTitle = '' }) {
  const [data, setData] = useState(null)
  const [billForm, setBillForm] = useState(null)
  const [payFor, setPayFor] = useState(null)
  const [toast, setToast] = useState('')
  const doctor = useRole() === 'doctor'
  const removeBill = async (b, s) => {
    const extra = s.payments.length ? ` সাথে এই বিলের ${toBnNum(s.payments.length)}টি জমাও (${taka(s.paid)}) মুছে যাবে।` : ''
    if (!window.confirm(`বিল ${b.code} "${b.title}" পুরোপুরি মুছে ফেলবেন?${extra} এটা ফেরানো যাবে না।`)) return
    try { await db.deleteBill(b.id); setToast(`${b.code} মুছে ফেলা হয়েছে`); load() } catch (e) { setToast(`হয়নি: ${e.message}`) }
  }
  const today = todayYmd()
  const load = useCallback(() => db.listBilling(patient.id).then(setData).catch((e) => setData({ error: e.message })), [patient.id])
  useEffect(() => { load() }, [load])
  const sum = useMemo(() => (data?.bills ? patientSummary(data.bills, data.payments, today) : null), [data, today])
  useEffect(() => { if (data?.bills && window.location.hash === '#billing') document.getElementById('billing')?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }, [data])

  if (!data) return <div className="panel"><Spinner label="হিসাব লোড হচ্ছে…" /></div>
  if (data.error) return <div className="panel err">হিসাব আনা যায়নি: {data.error}</div>

  const reminder = () => {
    const n = sum.next
    const text = `আসসালামু আলাইকুম ${patient.name},\nDr. Rayhan's Dental-এ আপনার চিকিৎসার বাকি ${taka(sum.due)}।${n ? `\nপরের কিস্তি ${taka(Number(n.amount) - n.paidPart)} · ${instWhen(n)}।` : ''}\nধন্যবাদ।`
    return waLink(patient.phone, text)
  }

  return (
    <div className="panel billing" id="billing">
      <div className="panel-head">
        <h3>হিসাব · টাকা ও কিস্তি</h3>
        <div className="row-gap">
          {sum.due > 0 && <a className="btn btn-ghost btn-sm" href={reminder()} target="_blank" rel="noreferrer"><Icon name="wa" size={16} /> বাকির কথা জানান</a>}
          <button className="btn btn-primary btn-sm" onClick={() => setBillForm({})}><Icon name="plus" size={16} /> নতুন বিল</button>
        </div>
      </div>
      <div className="bill-stats">
        <div><small>মোট বিল</small><b>{taka(sum.total)}</b></div>
        <div><small>জমা দিয়েছেন</small><b className="ok">{taka(sum.paid)}</b></div>
        <div><small>বাকি</small><b className={sum.due > 0 ? 'bad' : 'ok'}>{taka(sum.due)}</b></div>
        <div><small>পরের কিস্তি</small><b className="sm">{sum.next ? `${taka(Number(sum.next.amount) - sum.next.paidPart)} · ${instWhen(sum.next)}` : '—'}</b></div>
      </div>
      {sum.overdue > 0 && <div className="err sm">মেয়াদ পেরোনো কিস্তি: {taka(sum.overdue)}</div>}

      {data.bills.length === 0 && <p className="muted">এখনো কোনো বিল নেই। চিকিৎসার ফি ঠিক হলে "নতুন বিল" চাপুন।</p>}
      {data.bills.map((b) => {
        const s = summarizeBill(b, data.payments, today)
        const pct = s.total ? Math.min(100, Math.round((s.paid / s.total) * 100)) : 0
        return (
          <div key={b.id} className={`bill-card ${s.cancelled ? 'cancelled' : ''}`}>
            <div className="bill-top">
              <div>
                <b>{b.title}</b> <span className="muted sm">{b.code} · {dateBn(b.created_at?.slice(0, 10))}</span>
                <div className="muted sm">ফি {taka(b.amount)}{Number(b.discount) > 0 && ` − ছাড় ${taka(b.discount)}`} = {taka(s.total)}{s.insts.length > 1 && ` · ${toBnNum(s.insts.length)} কিস্তিতে`}</div>
              </div>
              <div className="bill-due">{s.cancelled ? <span className="muted">বাতিল</span> : s.due > 0 ? <>বাকি <b>{taka(s.due)}</b></> : <span className="b-chip b-paid">পুরো পরিশোধিত</span>}</div>
            </div>
            {!s.cancelled && <div className="bill-bar"><span style={{ width: `${pct}%` }} /></div>}
            {s.insts.length > 0 && (
              <ol className="inst-list">
                {s.insts.map((it, i) => (
                  <li key={it.id || i} className={`st-${it.status}`}>
                    <span>{ordinal(i)} কিস্তি</span><b>{taka(it.amount)}</b><span className="muted">{instWhen(it)}</span>
                    <span className={`b-chip ${STATUS[it.status][1]}`}>{STATUS[it.status][0]}{it.status === 'partial' && ` ${taka(it.paidPart)}`}</span>
                  </li>
                ))}
              </ol>
            )}
            {s.payments.length > 0 && (
              <details className="pay-hist"><summary>জমার ইতিহাস ({toBnNum(s.payments.length)})</summary>
                {s.payments.map((p) => (
                  <div key={p.id} className="pay-row"><span>{dateBn(p.paid_at)}</span><b>{taka(p.amount)}</b><span className="muted">{methodLabel(p.method)}{p.note ? ` · ${p.note}` : ''}</span><span className="muted sm">{p.code}</span>
                    {doctor && <button className="icon-btn" title="এই জমা মুছুন" onClick={async () => { if (window.confirm(`${taka(p.amount)} জমাটি মুছে দেবেন?`)) { await db.deletePayment(p.id); load() } }}><Icon name="trash" size={14} /></button>}</div>
                ))}
              </details>
            )}
            {(!s.cancelled || doctor) && (
              <div className="bill-actions">
                {!s.cancelled && s.due > 0 && <button className="btn btn-primary btn-sm" onClick={() => setPayFor({ bill: b, s })}>টাকা জমা</button>}
                {!s.cancelled && <button className="btn btn-ghost btn-sm" onClick={() => setBillForm(b)}>বিল / কিস্তি বদলান</button>}
                {!s.cancelled && s.paid === 0 && <button className="btn btn-ghost btn-sm" onClick={async () => { if (window.confirm('বিলটি বাতিল করবেন?')) { await db.saveBill({ id: b.id, status: 'cancelled' }, b.installments); load() } }}>বাতিল</button>}
                {doctor && <button className="btn btn-ghost btn-sm danger-text" onClick={() => removeBill(b, s)}><Icon name="trash" size={14} /> মুছুন</button>}
              </div>
            )}
          </div>
        )
      })}

      {billForm && <BillForm patient={patient} suggestTitle={suggestTitle} bill={billForm.id ? billForm : null} alreadyPaid={billForm.id ? summarizeBill(billForm, data.payments, today).paid : 0} onClose={() => setBillForm(null)}
        onSaved={(msg) => { setBillForm(null); setToast(msg); load() }} />}
      {payFor && <PaymentForm patient={patient} bill={payFor.bill} s={payFor.s} onClose={() => setPayFor(null)}
        onSaved={(msg) => { setPayFor(null); setToast(msg); load() }} />}
      <Toast msg={toast} onDone={() => setToast('')} />
    </div>
  )
}

function BillForm({ patient, bill, onClose, onSaved, suggestTitle = '', alreadyPaid = 0 }) {
  const today = todayYmd()
  const editing = !!bill
  const old = bill?.installments?.length ? [...bill.installments].sort((a, b) => a.seq - b.seq) : null
  const [f, setF] = useState(() => ({
    title: bill?.title || suggestTitle || '', amount: bill ? String(bill.amount) : '', discount: bill ? String(bill.discount || '') : '', note: bill?.note || '',
    plan: old ? (old.length === 1 ? 'full' : old[0].due_date ? 'dates' : 'visits') : 'full',
    count: old ? old.length : 3, first: old?.[0]?.due_date || today, gap: 1, unit: 'month',
    payNow: '', method: 'cash',
  }))
  const [rows, setRows] = useState(old ? old.map((o) => ({ amount: o.amount, due_date: o.due_date, due_label: o.due_label })) : null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const total = Math.max(0, num(f.amount) - num(f.discount))
  const set = (k) => (e) => { setF({ ...f, [k]: e.target.value }); if (['amount', 'discount', 'plan', 'count', 'first', 'gap', 'unit'].includes(k)) setRows(null) }
  const sched = rows || (f.plan === 'full' ? [{ seq: 1, amount: total, due_date: null, due_label: 'একবারে' }] : buildSchedule({ total, count: num(f.count), plan: f.plan, first: f.first, gap: num(f.gap) || 1, unit: f.unit }))
  const schedSum = sched.reduce((s, r) => s + num(r.amount), 0)
  const editRow = (i, patch) => setRows(sched.map((r, j) => (j === i ? { ...r, ...patch } : r)))

  const save = async () => {
    setErr('')
    if (!f.title.trim()) return setErr('চিকিৎসা বা কাজের নাম লিখুন।')
    if (!(num(f.amount) > 0)) return setErr('ফি লিখুন।')
    if (num(f.discount) > num(f.amount)) return setErr('ছাড় ফির চেয়ে বেশি হতে পারে না।')
    if (editing && total < alreadyPaid - 0.5) return setErr(`রোগী ইতিমধ্যে ${taka(alreadyPaid)} জমা দিয়েছেন। মোট বিল এর চেয়ে কম করা যাবে না; বেশি নেওয়া টাকা ফেরত দিলে জমার ইতিহাস থেকে সেই জমাটা মুছে দিন।`)
    if (Math.abs(schedSum - total) > 0.5) return setErr(`কিস্তিগুলোর যোগফল (${taka(schedSum)}) মোট বিলের (${taka(total)}) সমান হতে হবে।`)
    if (num(f.payNow) > total) return setErr('আজকের জমা মোট বিলের চেয়ে বেশি।')
    setBusy(true)
    try {
      const saved = await db.saveBill({ id: bill?.id, patient_id: patient.id, title: f.title.trim(), amount: num(f.amount), discount: num(f.discount), note: f.note, status: 'open' },
        sched.map((r) => ({ amount: num(r.amount), due_date: r.due_date || null, due_label: r.due_label || '' })))
      if (num(f.payNow) > 0) await db.addPayment({ patient_id: patient.id, bill_id: saved.id, amount: num(f.payNow), method: f.method, paid_at: today, note: 'বিল করার দিন' })
      onSaved(editing ? 'বিল আপডেট হয়েছে' : `বিল তৈরি হয়েছে${num(f.payNow) > 0 ? `, ${taka(f.payNow)} জমা নেওয়া হলো` : ''}`)
    } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }

  return (
    <Modal title={editing ? `বিল বদলান · ${bill.code}` : 'নতুন বিল'} onClose={onClose}>
      <div className="form-grid bill-form">
        <label className="full-col">চিকিৎসা / কাজ
          <input value={f.title} onChange={set('title')} list="bill-titles" placeholder="যেমন: রুট ক্যানাল — নিচের বাঁ দাঁত (৩৬)" />
          <datalist id="bill-titles">{Object.values(SERVICE_LABELS).map((t) => <option key={t} value={t} />)}<option value="পরামর্শ ফি (ভিজিট)" /><option value="এক্স-রে" /></datalist>
        </label>
        <label>মোট ফি (৳)<input inputMode="numeric" value={f.amount} onChange={set('amount')} placeholder="১৫০০০" /></label>
        <label>ছাড় (৳, ঐচ্ছিক)<input inputMode="numeric" value={f.discount} onChange={set('discount')} placeholder="০" /></label>
        <div className="full-col bill-total">রোগী দেবেন: <b>{taka(total)}</b></div>

        <div className="full-col">
          <div className="lbl">টাকা কীভাবে দেবেন</div>
          <div className="seg">
            {[['full', 'একবারে'], ['visits', 'প্রতি ভিজিটে কিস্তি'], ['dates', 'নির্দিষ্ট তারিখে কিস্তি']].map(([k, l]) => (
              <button key={k} type="button" className={f.plan === k ? 'on' : ''} onClick={() => set('plan')({ target: { value: k } })}>{l}</button>
            ))}
          </div>
        </div>
        {f.plan !== 'full' && <label>কয় কিস্তি<input type="number" min="2" max="24" value={f.count} onChange={set('count')} /></label>}
        {f.plan === 'dates' && <>
          <label>প্রথম কিস্তির তারিখ<input type="date" value={f.first} onChange={set('first')} /></label>
          <label>কিস্তির ফাঁক
            <div className="row-gap"><input type="number" min="1" max="12" value={f.gap} onChange={set('gap')} style={{ width: 70 }} />
              <select value={f.unit} onChange={set('unit')}><option value="month">মাস পরপর</option><option value="week">সপ্তাহ পরপর</option></select></div>
          </label>
        </>}

        {total > 0 && (
          <div className="full-col">
            <div className="lbl">কিস্তির তালিকা <span className="muted sm">(টাকা, তারিখ বা ভিজিট নিজে বদলাতে পারবেন)</span></div>
            <table className="sched">
              <tbody>
                {sched.map((r, i) => (
                  <tr key={i}>
                    <td>{f.plan === 'full' ? 'একবারে' : `${ordinal(i)} কিস্তি`}</td>
                    <td><input inputMode="numeric" value={r.amount} onChange={(e) => editRow(i, { amount: e.target.value })} /></td>
                    <td>{f.plan === 'dates'
                      ? <input type="date" value={r.due_date || ''} onChange={(e) => editRow(i, { due_date: e.target.value })} />
                      : <input value={r.due_label || ''} onChange={(e) => editRow(i, { due_label: e.target.value })} placeholder="কখন" />}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {Math.abs(schedSum - total) > 0.5 && <div className="err sm">যোগফল {taka(schedSum)}, হওয়া উচিত {taka(total)}।</div>}
          </div>
        )}

        {!editing && <>
          <label>আজ জমা দিচ্ছেন (৳, ঐচ্ছিক)<input inputMode="numeric" value={f.payNow} onChange={set('payNow')} placeholder="০" /></label>
          <label>কীভাবে<select value={f.method} onChange={set('method')}>{METHODS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        </>}
        <label className="full-col">নোট (ঐচ্ছিক)<input value={f.note} onChange={set('note')} placeholder="যেমন: ক্যাপের দাম আলাদা" /></label>
      </div>
      {err && <div className="err">{err}</div>}
      <div className="row-gap end"><button className="btn btn-ghost" onClick={onClose}>বাতিল</button><button className="btn btn-primary" onClick={save} disabled={busy}>{busy ? 'সেভ হচ্ছে…' : 'সেভ করুন'}</button></div>
    </Modal>
  )
}

function PaymentForm({ patient, bill, s, onClose, onSaved }) {
  const nextLeft = s.next ? Number(s.next.amount) - s.next.paidPart : s.due
  const [f, setF] = useState({ amount: String(Math.min(nextLeft, s.due)), method: 'cash', paid_at: todayYmd(), note: '' })
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const save = async () => {
    setErr('')
    const a = num(f.amount)
    if (!(a > 0)) return setErr('টাকার পরিমাণ লিখুন।')
    if (a > s.due + 0.5) return setErr(`বাকি মাত্র ${taka(s.due)}।`)
    setBusy(true)
    try {
      await db.addPayment({ patient_id: patient.id, bill_id: bill.id, amount: a, method: f.method, paid_at: f.paid_at, note: f.note })
      onSaved(`${taka(a)} জমা হয়েছে। বাকি ${taka(Math.max(0, s.due - a))}`)
    } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }
  return (
    <Modal title={`টাকা জমা · ${bill.title}`} onClose={onClose}>
      <div className="form-grid">
        <div className="full-col muted">বাকি {taka(s.due)}{s.next && ` · পরের কিস্তি ${taka(nextLeft)} (${instWhen(s.next)})`}</div>
        <label>টাকা (৳)<input autoFocus inputMode="numeric" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} /></label>
        <label>কীভাবে<select value={f.method} onChange={(e) => setF({ ...f, method: e.target.value })}>{METHODS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        <label>তারিখ<input type="date" value={f.paid_at} onChange={(e) => setF({ ...f, paid_at: e.target.value })} /></label>
        <label>নোট (ঐচ্ছিক)<input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder="যেমন: বিকাশ TrxID" /></label>
      </div>
      {err && <div className="err">{err}</div>}
      <div className="row-gap end"><button className="btn btn-ghost" onClick={onClose}>বাতিল</button><button className="btn btn-primary" onClick={save} disabled={busy}>{busy ? 'সেভ হচ্ছে…' : 'জমা নিন'}</button></div>
    </Modal>
  )
}

/* Shared numbers for the dashboard and the money page. */
function moneyOverview(data, today) {
  const month = today.slice(0, 7)
  const pays = data.payments || []
  const sumP = (f) => pays.filter(f).reduce((s, p) => s + (Number(p.amount) || 0), 0)
  const byPt = new Map()
  for (const b of data.bills || []) {
    if (!b.patient) continue
    const e = byPt.get(b.patient.id) || { patient: b.patient, bills: [] }
    e.bills.push(b); byPt.set(b.patient.id, e)
  }
  const dues = [...byPt.values()].map((e) => ({ ...e, sum: patientSummary(e.bills, pays.filter((p) => p.patient_id === e.patient.id), today) })).filter((e) => e.sum.due > 0)
  const dueNow = dues.filter((e) => e.sum.overdue > 0 || (e.sum.next?.due_date && e.sum.next.due_date <= today))
  return {
    today: sumP((p) => p.paid_at === today), month: sumP((p) => (p.paid_at || '').startsWith(month)),
    due: dues.reduce((s, e) => s + e.sum.due, 0), overdue: dues.reduce((s, e) => s + e.sum.overdue, 0),
    dues, dueNow, recent: pays.slice(0, 6),
  }
}

/* Money page: who still owes (বাকি) and what came in (জমা). */
export default function Dues() {
  const [data, setData] = useState(null)
  const [tab, setTab] = useState(() => (new URLSearchParams(window.location.search).get('tab') === 'paid' ? 'paid' : 'due'))
  const [q, setQ] = useState('')
  const today = todayYmd()
  const [range, setRange] = useState({ from: today, to: today, preset: 'today' })
  useEffect(() => { db.listAllBilling().then(setData).catch((e) => setData({ error: e.message })) }, [])
  const ov = useMemo(() => (data?.bills ? moneyOverview(data, today) : null), [data, today])
  const match = (p) => !q || `${p?.name} ${p?.code} ${p?.phone}`.toLowerCase().includes(q.toLowerCase())
  const rows = useMemo(() => (ov ? ov.dues.filter((e) => match(e.patient))
    .sort((a, b) => (b.sum.overdue > 0) - (a.sum.overdue > 0) || (a.sum.next?.due_date || '9999').localeCompare(b.sum.next?.due_date || '9999') || b.sum.due - a.sum.due) : []), [ov, q]) // eslint-disable-line react-hooks/exhaustive-deps
  const paid = useMemo(() => (data?.payments || []).filter((p) => p.paid_at >= range.from && p.paid_at <= range.to && match(p.patient)), [data, range, q]) // eslint-disable-line react-hooks/exhaustive-deps
  const paidTotal = paid.reduce((s, p) => s + (Number(p.amount) || 0), 0)
  const byMethod = METHODS.map(([k, l]) => [l, paid.filter((p) => p.method === k).reduce((s, p) => s + Number(p.amount), 0)]).filter(([, v]) => v > 0)
  const preset = (k) => {
    const month = `${today.slice(0, 7)}-01`
    setRange(k === 'today' ? { from: today, to: today, preset: k } : k === 'month' ? { from: month, to: today, preset: k } : { ...range, preset: 'custom' })
  }

  if (!data) return <Spinner label="লোড হচ্ছে…" />
  if (data.error) return <div className="err">{data.error}</div>
  return (
    <div>
      <div className="title-row"><h1 className="admin-h1">টাকার হিসাব</h1></div>
      <MoneyStats ov={ov} />
      <div className="money-tabs">
        <button className={tab === 'due' ? 'on' : ''} onClick={() => setTab('due')}>বাকি ({toBnNum(rows.length)} জন)</button>
        <button className={tab === 'paid' ? 'on' : ''} onClick={() => setTab('paid')}>জমা</button>
      </div>
      <div className="quick-find"><Icon name="search" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="নাম, আইডি বা মোবাইল" /></div>

      {tab === 'due' && (rows.length === 0 ? <p className="muted panel">কোনো বাকি নেই।</p> : (
        <div className="dues-list">
          {rows.map(({ patient: p, sum }) => (
            <Link key={p.id} to={`/admin/patients/${p.id}#billing`} className={`dues-row ${sum.overdue > 0 ? 'over' : ''}`}>
              <div><b>{p.name}</b><small className="muted">{p.code} · {p.phone}</small></div>
              <div className="dues-next">{sum.next ? <>পরের কিস্তি {taka(Number(sum.next.amount) - sum.next.paidPart)}<small>{instWhen(sum.next)}</small></> : '—'}</div>
              <div className="dues-amt">{sum.overdue > 0 && <span className="b-chip b-over">মেয়াদ পেরিয়েছে</span>}<b>{taka(sum.due)}</b></div>
            </Link>
          ))}
        </div>
      ))}

      {tab === 'paid' && (
        <div className="panel">
          <div className="paid-filter">
            <div className="seg">
              <button className={range.preset === 'today' ? 'on' : ''} onClick={() => preset('today')}>আজ</button>
              <button className={range.preset === 'month' ? 'on' : ''} onClick={() => preset('month')}>এই মাস</button>
              <button className={range.preset === 'custom' ? 'on' : ''} onClick={() => preset('custom')}>তারিখ বাছুন</button>
            </div>
            {range.preset === 'custom' && <span className="row-gap"><input type="date" value={range.from} onChange={(e) => setRange({ ...range, from: e.target.value })} /> থেকে <input type="date" value={range.to} onChange={(e) => setRange({ ...range, to: e.target.value })} /></span>}
          </div>
          <div className="paid-total">মোট জমা <b>{taka(paidTotal)}</b> · {toBnNum(paid.length)}টি রসিদ{byMethod.length > 0 && <span className="muted"> ({byMethod.map(([l, v]) => `${l} ${taka(v)}`).join(' · ')})</span>}</div>
          {paid.length === 0 ? <p className="muted">এই সময়ে কোনো জমা নেই।</p> : paid.map((p) => (
            <Link key={p.id} to={`/admin/patients/${p.patient_id}#billing`} className="paid-row">
              <span>{dateBn(p.paid_at)}</span><span><b>{p.patient?.name || '—'}</b> <small className="muted">{p.patient?.code}</small></span>
              <span className="muted">{methodLabel(p.method)}</span><small className="muted">{p.code}</small><b>{taka(p.amount)}</b>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}

function MoneyStats({ ov }) {
  if (!ov) return null
  return (
    <div className="stat-row money-stats">
      <Link to="/admin/dues?tab=paid" className="stat"><small>আজ জমা</small><b className="ok">{taka(ov.today)}</b></Link>
      <Link to="/admin/dues?tab=paid" className="stat"><small>এই মাসে জমা</small><b>{taka(ov.month)}</b></Link>
      <Link to="/admin/dues" className="stat"><small>মোট বাকি · {toBnNum(ov.dues.length)} জন</small><b className={ov.due > 0 ? 'bad' : ''}>{taka(ov.due)}</b></Link>
      <Link to="/admin/dues" className="stat"><small>মেয়াদ পেরোনো কিস্তি</small><b className={ov.overdue > 0 ? 'bad' : ''}>{taka(ov.overdue)}</b></Link>
    </div>
  )
}

/* Dashboard panel: recent payments and installments due now. */
export function MoneyPanel() {
  const [ov, setOv] = useState(null)
  const today = todayYmd()
  useEffect(() => { db.listAllBilling().then((d) => setOv(moneyOverview(d, today))).catch(() => setOv({ error: true })) }, [today])
  if (!ov) return <div className="panel"><Spinner label="টাকার হিসাব…" /></div>
  if (ov.error) return null
  return (
    <>
      <div className="panel-head dash-money-head"><h3>টাকার হিসাব</h3><Link to="/admin/dues">সব →</Link></div>
      <MoneyStats ov={ov} />
      <div className="dash-grid">
        <div className="panel">
          <div className="panel-head"><h3>সাম্প্রতিক জমা</h3><Link to="/admin/dues?tab=paid">সব →</Link></div>
          {ov.recent.length === 0 && <p className="muted">এখনো কোনো জমা নেই। রোগীর প্রোফাইল → "হিসাব" থেকে বিল ও জমা যোগ করুন।</p>}
          {ov.recent.map((p) => (
            <Link key={p.id} to={`/admin/patients/${p.patient_id}#billing`} className="mini-row link">
              <b>{taka(p.amount)}</b><span>{p.patient?.name}<small className="muted"> · {methodLabel(p.method)}</small></span><small className="muted">{dateBn(p.paid_at)}</small>
            </Link>
          ))}
        </div>
        <div className="panel">
          <div className="panel-head"><h3>আজ বা আগেই পাওনা কিস্তি</h3><Link to="/admin/dues">সব →</Link></div>
          {ov.dueNow.length === 0 && <p className="muted">আজ কোনো কিস্তি পাওনা নেই।</p>}
          {ov.dueNow.slice(0, 6).map(({ patient: p, sum }) => (
            <Link key={p.id} to={`/admin/patients/${p.id}#billing`} className="mini-row link">
              <b className={sum.overdue > 0 ? 'bad' : ''}>{taka(sum.overdue || (Number(sum.next.amount) - sum.next.paidPart))}</b>
              <span>{p.name}<small className="muted"> · {p.phone}</small></span><small className="muted">{sum.next ? instWhen(sum.next) : ''}</small>
            </Link>
          ))}
        </div>
      </div>
    </>
  )
}
