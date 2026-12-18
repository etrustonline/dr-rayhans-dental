// Today's queue: order, serial labels and estimated times.
// Used by the website (queue page, TV screen, staff Line page, demo mode) and by the
// send-reminders function, so patients, staff and notifications always see the same numbers.
// Plain JavaScript with no imports so both Vite and Deno can load it.

const DHAKA_MS = 6 * 60 * 60 * 1000
const MIN = 60000

export const slotMin = (hhmm) => {
  const [h, m] = String(hhmm).split(':').map(Number)
  return h * 60 + m
}
// Clock time (ms) of a Dhaka date + "HH:MM".
export const dhakaMs = (day, hhmm) => Date.parse(`${day}T00:00:00Z`) - DHAKA_MS + slotMin(hhmm) * MIN
export const dhakaHHMM = (ms) => new Date(ms + DHAKA_MS).toISOString().slice(11, 16)
export const dhakaDay = (ms = Date.now()) => new Date(ms + DHAKA_MS).toISOString().slice(0, 10)

export const STATE = { serving: 'serving', completed: 'done', 'no-show': 'absent' }
export const queueState = (status) => STATE[status] || 'waiting'

// Calling order: the slot time unless staff moved someone (queue_key), then who booked first.
// Serial labels: booked patients 1, 2, 3… by slot time; walk-ins W1, W2… in the order they came.
export function orderRows(rows) {
  const key = (a) => (a.queue_key ?? slotMin(a.appt_time))
  const booked = rows.filter((a) => !a.walk_in).sort((x, y) => slotMin(x.appt_time) - slotMin(y.appt_time) || String(x.created_at).localeCompare(String(y.created_at)))
  const walk = rows.filter((a) => a.walk_in).sort((x, y) => String(x.created_at).localeCompare(String(y.created_at)))
  const label = new Map()
  booked.forEach((a, i) => label.set(a, String(i + 1)))
  walk.forEach((a, i) => label.set(a, `W${i + 1}`))
  return [...rows].sort((x, y) => key(x) - key(y) || String(x.created_at).localeCompare(String(y.created_at)))
    .map((a) => ({ ...a, serial: label.get(a), key: key(a) }))
}

const round5 = (m) => Math.round(m / 5) * 5
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))

// board = { day, now, slot, busy_until, items: [{ serial, time, state, called_at, done_at, dur, … }] }
// items must already be in calling order. Returns the same items with eta (ms), etaTime ("HH:MM"),
// late (minutes behind the booked time) and ahead (people before them who are waiting or inside),
// plus the day's average visit length, whether staff use the queue today, and the overall delay.
export function withEta(board, nowMs = Date.now()) {
  const slot = Number(board.slot) || 30
  const items = board.items || []
  // Typical visit today: median of the last few ordinary visits, with the slot length counted twice
  // so one very long case (or one very short one) does not swing everyone's estimate.
  const visits = items
    .filter((i) => i.called_at && i.done_at && !i.dur)
    .map((i) => (Date.parse(i.done_at) - Date.parse(i.called_at)) / MIN)
    .filter((m) => m >= 2 && m <= 240)
    .slice(-6)
  const pool = [slot, slot, ...visits].sort((x, y) => x - y)
  const mid = pool.length / 2
  const median = pool.length % 2 ? pool[Math.floor(mid)] : (pool[mid - 1] + pool[mid]) / 2
  const avg = Math.round(clamp(median, 5, 90))
  const busyUntil = board.busy_until ? Date.parse(board.busy_until) : 0
  const inUse = items.some((i) => i.called_at) || busyUntil > nowMs
  const serving = items.find((i) => i.state === 'serving') || null

  let t = nowMs
  if (serving) {
    const started = serving.called_at ? Date.parse(serving.called_at) : nowMs
    const expected = Math.max(Number(serving.dur) || 0, avg)
    t = Math.max(started + expected * MIN, nowMs + 5 * MIN)
  }
  if (busyUntil > t) t = busyUntil

  let ahead = serving ? 1 : 0
  const out = items.map((i) => {
    if (i.state !== 'waiting') return { ...i, eta: null, etaTime: null, late: 0, ahead: null }
    const booked = dhakaMs(board.day, i.time)
    let eta = booked
    if (inUse) {
      eta = Math.max(t, booked)
      t = eta + Math.max(Number(i.dur) || 0, avg) * MIN
    }
    const row = { ...i, eta, etaTime: dhakaHHMM(eta), late: Math.max(0, round5((eta - booked) / MIN)), ahead }
    ahead += 1
    return row
  })

  const next = out.find((i) => i.state === 'waiting')
  let delay = next ? next.late : 0
  if (!next && serving) {
    const end = dhakaMs(board.day, serving.time) + Math.max(Number(serving.dur) || 0, slot) * MIN
    delay = Math.max(0, round5((nowMs - end) / MIN))
  }
  return { ...board, items: out, avg, inUse, serving, delay }
}
