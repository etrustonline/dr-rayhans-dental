// Money helpers for patient bills, installments and payments.
const BN = '০১২৩৪৫৬৭৮৯'
export const toBnNum = (s) => String(s).replace(/\d/g, (d) => BN[d])
export const taka = (n) => `৳${toBnNum(Math.round(Number(n) || 0).toLocaleString('en-IN'))}`
export const num = (v) => {
  const n = Number(String(v ?? '').replace(/[০-৯]/g, (d) => BN.indexOf(d)).replace(/[^\d.]/g, ''))
  return Number.isFinite(n) ? n : 0
}
export const METHODS = [['cash', 'নগদ (ক্যাশ)'], ['bkash', 'বিকাশ'], ['nagad', 'নগদ (অ্যাপ)'], ['rocket', 'রকেট'], ['card', 'কার্ড'], ['bank', 'ব্যাংক'], ['other', 'অন্যান্য']]
export const methodLabel = (m) => (METHODS.find(([k]) => k === m) || [m, m])[1]

// Split a total into n parts, rounded to 10 taka; the last part takes the remainder.
export function splitEven(total, n) {
  n = Math.max(1, Math.min(24, Math.round(n) || 1))
  const each = Math.floor(total / n / 10) * 10
  const parts = Array.from({ length: n }, () => each)
  parts[n - 1] = Math.round((total - each * (n - 1)) * 100) / 100
  return parts
}

const addDays = (ymd, d) => { const t = new Date(`${ymd}T00:00:00Z`); t.setUTCDate(t.getUTCDate() + d); return t.toISOString().slice(0, 10) }
const addMonths = (ymd, m) => { const t = new Date(`${ymd}T00:00:00Z`); const day = t.getUTCDate(); t.setUTCDate(1); t.setUTCMonth(t.getUTCMonth() + m); const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate(); t.setUTCDate(Math.min(day, last)); return t.toISOString().slice(0, 10) }
const ORD = ['১ম', '২য়', '৩য়', '৪র্থ', '৫ম', '৬ষ্ঠ', '৭ম', '৮ম', '৯ম', '১০ম']
export const ordinal = (i) => ORD[i] || `${toBnNum(i + 1)}তম`

// plan: 'visits' -> one part per visit; 'dates' -> fixed dates (every `gap` of `unit` from `first`)
export function buildSchedule({ total, count, plan, first, gap = 1, unit = 'month' }) {
  const parts = splitEven(total, count)
  return parts.map((amount, i) => ({
    seq: i + 1, amount,
    due_date: plan === 'dates' && first ? (unit === 'week' ? addDays(first, 7 * gap * i) : addMonths(first, gap * i)) : null,
    due_label: plan === 'visits' ? (i === 0 ? '১ম ভিজিটে (আজ)' : `${ordinal(i)} ভিজিটে`) : '',
  }))
}

export function summarizeBill(bill, payments, today) {
  const total = Math.max(0, (Number(bill.amount) || 0) - (Number(bill.discount) || 0))
  const pays = payments.filter((p) => p.bill_id === bill.id)
  const paid = pays.reduce((s, p) => s + (Number(p.amount) || 0), 0)
  const due = Math.max(0, Math.round((total - paid) * 100) / 100)
  let left = paid
  const insts = [...(bill.installments || [])].sort((a, b) => a.seq - b.seq).map((it) => {
    const amt = Number(it.amount) || 0
    const got = Math.min(amt, Math.max(0, left)); left -= got
    const status = got >= amt - 0.001 ? 'paid' : it.due_date && it.due_date < today ? 'overdue' : got > 0 ? 'partial' : 'due'
    return { ...it, paidPart: got, status }
  })
  const next = insts.find((i) => i.status !== 'paid') || null
  const overdue = insts.filter((i) => i.status === 'overdue').reduce((s, i) => s + (Number(i.amount) - i.paidPart), 0)
  return { total, paid, due, insts, next, overdue, payments: pays, cancelled: bill.status === 'cancelled' }
}

export function patientSummary(bills, payments, today) {
  const live = bills.filter((b) => b.status !== 'cancelled')
  const list = live.map((b) => ({ bill: b, ...summarizeBill(b, payments, today) }))
  const sum = (k) => list.reduce((s, x) => s + x[k], 0)
  const nexts = list.map((x) => x.next).filter(Boolean)
  const nextDated = nexts.filter((n) => n.due_date).sort((a, b) => a.due_date.localeCompare(b.due_date))[0]
  return { list, total: sum('total'), paid: sum('paid'), due: sum('due'), overdue: sum('overdue'), next: nextDated || nexts[0] || null }
}
