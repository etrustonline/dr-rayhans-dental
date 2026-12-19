// Phone (web push) notifications for booked patients who turned reminders on.
// Called every minute by pg_cron. Email is used only once, for the booking confirmation.
//
// What a patient gets:
//   - 60, 45, 30 and 15 minutes before their (estimated) time
//   - "2 people ahead of you" and "you're next", once staff run the line with the Next button
//   - "the doctor is running late, your new estimated time is …" at 20+ minutes late (again at 45, 75, 120)
//   - "it's your turn now" when staff call them in (or at the booked time if the line isn't used today)
// Estimated times come from supabase/functions/_shared/queue.js, the same code the website uses.
// At most one notification per patient per run, and none within 4 minutes of the last one
// (except "it's your turn"). Every notice is claimed in reminder_log first, so nothing goes twice.
import { createClient } from 'npm:@supabase/supabase-js@2'
import webpush from 'npm:web-push@3.6.7'
import { dhakaDay, dhakaMs, orderRows, queueState, withEta } from '../_shared/queue.js'

const OFFSETS = [60, 45, 30, 15]
const MIN = 60000
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { 'Content-Type': 'application/json' } })

function secretKey(): string {
  try {
    const keys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}')
    const k = keys.default || Object.values(keys)[0]
    if (typeof k === 'string' && k) return k
  } catch { /* fall back below */ }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
}
const bn = (s: string | number) => String(s).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[Number(d)])
function bnTime(hhmm: string) {
  const [h, m] = hhmm.split(':').map(Number)
  const part = h < 12 ? 'সকাল' : h < 15 ? 'দুপুর' : h < 18 ? 'বিকাল' : h < 20 ? 'সন্ধ্যা' : 'রাত'
  return bn(`${part} ${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')}`)
}

type Sub = { id: string; endpoint: string; p256dh: string; auth: string }
type Notice = { kind: string; mb: number; title: string; body: string; always?: boolean }

// Which notices are due for one booking right now (pure, so it can be tested).
// deno-lint-ignore no-explicit-any
export function dueNotices(a: any, q: any, inUse: boolean, now: number): Notice[] {
  const serial = q ? q.serial : ''
  const tag = serial ? ` · সিরিয়াল ${bn(serial)}` : ''
  const due: Notice[] = []
  if (a.status === 'serving') {
    const calledAgo = a.called_at ? (now - Date.parse(a.called_at)) / MIN : 99
    if (calledAgo <= 10) due.push({ kind: 'called', mb: 0, always: true, title: 'এখন আপনার পালা', body: `${a.name}${tag} · চেম্বারে চলে আসুন। Dr. Rayhan's Dental, মতিঝিল।` })
    return due
  }
  const eta = q?.eta ?? dhakaMs(a.appt_date, a.appt_time)
  const left = (eta - now) / MIN
  const late = q?.late || 0
  const when = late >= 10 ? `আনুমানিক ${bnTime(q.etaTime)}` : bnTime(a.appt_time)
  if (q && inUse && q.ahead === 1) due.push({ kind: 'ahead', mb: 1, title: 'আপনি পরের জন', body: `${a.name}${tag} · আপনার আগে আর ১ জন চেম্বারে আছেন। চেম্বারের সামনে চলে আসুন।` })
  if (q && inUse && q.ahead === 2) due.push({ kind: 'ahead', mb: 2, title: 'আপনার আগে আর ২ জন', body: `${a.name}${tag} · ${when}। কাছাকাছি থাকুন।` })
  // Running late: tell once at 20+ minutes, again only if it reaches 45, 75 or 120.
  const step = [120, 75, 45, 20].find((x) => late >= x)
  if (q && step && q.ahead >= 2 && left <= 120) {
    due.push({ kind: 'delay', mb: step, title: 'ডাক্তার একটু দেরিতে চলছেন', body: `${a.name}${tag} · আপনার আনুমানিক সময় এখন ${bnTime(q.etaTime)} (বুকিং ছিল ${bnTime(a.appt_time)})। আগে এসে বসে থাকার দরকার নেই।` })
  }
  // Once the line is moving and they are 1 or 2 away, the "people ahead" notices replace the clock ones.
  const close = q && inUse && q.ahead <= 2
  const m = close ? undefined : OFFSETS.find((o) => left <= o && left > o - 15)
  if (m !== undefined) {
    const mins = Math.max(1, Math.round(left))
    due.push({ kind: 'time', mb: m, title: `${bn(mins)} মিনিট পর আপনার অ্যাপয়েন্টমেন্ট`, body: `${a.name}, ${when}${tag} · Dr. Rayhan's Dental, মতিঝিল। ১০ মিনিট আগে আসুন।` })
  }
  // Line not used today: "it's your time" at the booked time instead of when called in.
  if (!inUse && left <= 0 && left > -5) due.push({ kind: 'time', mb: 0, title: 'এখন আপনার অ্যাপয়েন্টমেন্টের সময়', body: `${a.name}, ${bnTime(a.appt_time)}${tag} · চেম্বারে চলে আসুন। সিরিয়াল কত দূর, "আজকের সিরিয়াল" পেজে দেখুন।` })
  return due
}

// From what is due and what was already logged: what to claim now, and which one to send.
// deno-lint-ignore no-explicit-any
export function choose(due: Notice[], log: any[], now: number) {
  const had = (n: Notice) => log.some((l) => l.kind === n.kind && l.minutes_before === n.mb)
  const maxDelay = Math.max(0, ...log.filter((l) => l.kind === 'delay').map((l) => l.minutes_before))
  const fresh = due.filter((n) => !had(n) && !(n.kind === 'delay' && n.mb <= maxDelay))
  const lastSent = Math.max(0, ...log.filter((l) => l.ok).map((l) => Date.parse(l.sent_at)))
  const quiet = now - lastSent < 4 * MIN
  const send = fresh.find((n) => n.always) || (quiet ? null : fresh[0]) || null
  return { fresh, send }
}

if (import.meta.main) Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'method' }, 405)
  const db = createClient(Deno.env.get('SUPABASE_URL')!, secretKey(), { auth: { persistSession: false } })
  const { data: cfg, error: cfgErr } = await db.rpc('reminder_config')
  if (cfgErr || !cfg) return json({ error: 'config' }, 500)
  if (req.headers.get('x-cron-secret') !== cfg.reminder_cron_secret) return json({ error: 'forbidden' }, 403)
  webpush.setVapidDetails('mailto:drrayhansdental11121@gmail.com', cfg.reminder_vapid_public, cfg.reminder_vapid_private)

  const now = Date.now()
  const today = dhakaDay(now)
  const tomorrow = dhakaDay(now + 864e5)
  const [{ data: appts, error }, { data: settings }, { data: day }] = await Promise.all([
    db.from('appointments')
      .select('id, code, name, phone, appt_date, appt_time, status, walk_in, queue_key, created_at, called_at, done_at, duration_min, push_subscriptions(id, endpoint, p256dh, auth)')
      .in('appt_date', [today, tomorrow]).neq('status', 'cancelled').neq('name', 'ডাক্তারের জন্য সংরক্ষিত'),
    db.from('clinic_settings').select('data').eq('id', 1).maybeSingle(),
    db.from('queue_days').select('busy_until').eq('day', today).maybeSingle(),
  ])
  if (error) return json({ error: error.message }, 500)
  const slot = Number(settings?.data?.slotMinutes) || 30

  // Today's line with estimated times (same maths as the website).
  const ordered = orderRows((appts || []).filter((a) => a.appt_date === today))
  const board = withEta({
    day: today, slot, busy_until: day?.busy_until || null,
    items: ordered.map((a) => ({ ...a, time: a.appt_time, state: queueState(a.status), dur: a.duration_min })),
  }, now)
  const byId = new Map(board.items.map((i: { id: string }) => [i.id, i]))

  const report: unknown[] = []
  for (const a of appts || []) {
    const subs: Sub[] = a.push_subscriptions || []
    if (!subs.length || !['pending', 'confirmed', 'serving'].includes(a.status)) continue
    const due = dueNotices(a, a.appt_date === today ? byId.get(a.id) : null, board.inUse, now)
    if (!due.length) continue
    const { data: log } = await db.from('reminder_log').select('kind, minutes_before, ok, sent_at').eq('appointment_id', a.id)
    const { fresh, send } = choose(due, log || [], now)

    // Claim everything due now; the ones not sent are marked skipped so they never pile up later.
    for (const n of fresh) {
      const { data: claim } = await db.from('reminder_log')
        .upsert({ appointment_id: a.id, kind: n.kind, minutes_before: n.mb, channel: 'push', ok: n === send ? null : false, detail: n === send ? null : 'skipped' },
          { onConflict: 'appointment_id,kind,minutes_before,channel', ignoreDuplicates: true })
        .select('id')
      if (n !== send || !claim?.length) continue
      const payload = JSON.stringify({ title: n.title, body: n.body, tag: `appt-${a.code}`, url: '/queue' })
      const results = await Promise.allSettled(subs.map((s) =>
        webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 900, urgency: 'high' })
          .catch(async (e: { statusCode?: number }) => {
            if (e.statusCode === 404 || e.statusCode === 410) await db.from('push_subscriptions').delete().eq('id', s.id)
            throw e
          })))
      const ok = results.some((r) => r.status === 'fulfilled')
      const detail = results.map((r) => r.status === 'fulfilled' ? 'ok' : String((r.reason as { statusCode?: number })?.statusCode || r.reason)).join(',')
      await db.from('reminder_log').update({ ok, detail }).eq('id', claim[0].id)
      report.push({ code: a.code, kind: n.kind, mb: n.mb, ok })
    }
  }
  return json({ ok: true, inUse: board.inUse, delay: board.delay, sent: report })
})
