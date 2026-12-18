// Appointment reminders: 60, 45, 30 and 15 minutes before each booking, and one more at the start time.
// Called every minute by pg_cron. Sends a phone (web push) notification to every browser that
// turned reminders on for the booking. Reminders are phone notifications only: email is used
// just once, for the booking confirmation (sent from the booking page).
// Each reminder is claimed in reminder_log first, so nothing is sent twice.
// Keys come from Vault through public.reminder_config() (VAPID pair + cron secret).
import { createClient } from 'npm:@supabase/supabase-js@2'
import webpush from 'npm:web-push@3.6.7'

// Minutes before the start. 0 = "it's your time now", sent in the first 5 minutes after the start.
const OFFSETS = [60, 45, 30, 15, 0]
const DHAKA_MS = 6 * 60 * 60 * 1000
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
// Appointment start as a UTC timestamp (Dhaka is UTC+6 all year).
const startsAt = (date: string, time: string) => Date.parse(`${date}T${time}:00Z`) - DHAKA_MS

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'method' }, 405)
  const db = createClient(Deno.env.get('SUPABASE_URL')!, secretKey(), { auth: { persistSession: false } })
  const { data: cfg, error: cfgErr } = await db.rpc('reminder_config')
  if (cfgErr || !cfg) return json({ error: 'config' }, 500)
  if (req.headers.get('x-cron-secret') !== cfg.reminder_cron_secret) return json({ error: 'forbidden' }, 403)
  webpush.setVapidDetails('mailto:drrayhansdental11121@gmail.com', cfg.reminder_vapid_public, cfg.reminder_vapid_private)

  const now = Date.now()
  const today = new Date(now + DHAKA_MS).toISOString().slice(0, 10)
  const tomorrow = new Date(now + DHAKA_MS + 864e5).toISOString().slice(0, 10)
  const { data: appts, error } = await db.from('appointments')
    .select('id, code, name, appt_date, appt_time, status, phone, push_subscriptions(id, endpoint, p256dh, auth)')
    .in('appt_date', [today, tomorrow]).in('status', ['pending', 'confirmed']).neq('phone', '—')
  if (error) return json({ error: error.message }, 500)

  const report: unknown[] = []

  for (const a of appts || []) {
    const left = (startsAt(a.appt_date, a.appt_time) - now) / 60000
    if (left <= -5 || left > 60) continue
    // The one reminder whose window we are in (e.g. 44 minutes left -> the 45-minute reminder;
    // from the start time to 5 minutes after -> the "now" reminder).
    const m = OFFSETS.find((o) => left <= o && left > (o === 0 ? -5 : o - 15))
    if (m === undefined) continue
    const mins = Math.max(1, Math.round(left))
    const title = m === 0 ? 'এখন আপনার অ্যাপয়েন্টমেন্টের সময়' : `${mins} মিনিট পর আপনার অ্যাপয়েন্টমেন্ট`
    const body = m === 0
      ? `${a.name}, ${bnTime(a.appt_time)} · সিরিয়াল ${a.code} · চেম্বারে চলে আসুন। আপনার সিরিয়াল কত দূর, "আজকের সিরিয়াল" পেজে দেখুন।`
      : `${a.name}, ${bnTime(a.appt_time)} · সিরিয়াল ${a.code} · Dr. Rayhan's Dental, মতিঝিল। ১০ মিনিট আগে আসুন।`

    if (!a.push_subscriptions?.length) continue
    {
      const channel = 'push'
      // Claim this reminder; if another run already did, skip it.
      const { data: claim } = await db.from('reminder_log')
        .upsert({ appointment_id: a.id, minutes_before: m, channel }, { onConflict: 'appointment_id,minutes_before,channel', ignoreDuplicates: true })
        .select('id')
      if (!claim?.length) continue
      const payload = JSON.stringify({ title, body, tag: `appt-${a.code}`, url: '/queue' })
      const results = await Promise.allSettled(a.push_subscriptions.map((s: { id: string; endpoint: string; p256dh: string; auth: string }) =>
        webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 900, urgency: 'high' })
          .catch(async (e: { statusCode?: number }) => {
            if (e.statusCode === 404 || e.statusCode === 410) await db.from('push_subscriptions').delete().eq('id', s.id)
            throw e
          })))
      const ok = results.some((r) => r.status === 'fulfilled')
      const detail = results.map((r) => r.status === 'fulfilled' ? 'ok' : String((r.reason as { statusCode?: number })?.statusCode || r.reason)).join(',')
      await db.from('reminder_log').update({ ok, detail }).eq('id', claim[0].id)
      report.push({ code: a.code, m, channel, ok })
    }
  }
  return json({ ok: true, sent: report })
})
