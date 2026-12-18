// Appointment reminders: 60, 45, 30 and 15 minutes before each booking.
// Called every minute by pg_cron (see supabase/schema.sql). Sends a phone (web push) notification
// to every browser that turned reminders on for the booking, and an email when the booking has one.
// Each reminder is claimed in reminder_log first, so nothing is sent twice.
//
// Keys come from Vault through public.reminder_config() (VAPID pair + cron secret).
// Email (optional) uses EmailJS; secrets: EMAILJS_SERVICE_ID, EMAILJS_PUBLIC_KEY,
// EMAILJS_PRIVATE_KEY, EMAILJS_REMINDER_TEMPLATE.
import { createClient } from 'npm:@supabase/supabase-js@2'
import webpush from 'npm:web-push@3.6.7'

const OFFSETS = [60, 45, 30, 15]
const DHAKA_MS = 6 * 60 * 60 * 1000
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { 'Content-Type': 'application/json' } })

function secretKey(): string {
  const keys = Deno.env.get('SUPABASE_SECRET_KEYS')
  if (keys) return JSON.parse(keys)['default']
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
    .select('id, code, name, email, appt_date, appt_time, status, phone, push_subscriptions(id, endpoint, p256dh, auth)')
    .in('appt_date', [today, tomorrow]).in('status', ['pending', 'confirmed']).neq('phone', '—')
  if (error) return json({ error: error.message }, 500)

  const ej = {
    service: Deno.env.get('EMAILJS_SERVICE_ID'), pub: Deno.env.get('EMAILJS_PUBLIC_KEY'),
    priv: Deno.env.get('EMAILJS_PRIVATE_KEY'), template: Deno.env.get('EMAILJS_REMINDER_TEMPLATE'),
  }
  const emailOn = !!(ej.service && ej.pub && ej.template)
  const report: unknown[] = []

  for (const a of appts || []) {
    const left = (startsAt(a.appt_date, a.appt_time) - now) / 60000
    if (left <= 0 || left > 60) continue
    // The one reminder whose window we are in (e.g. 44 minutes left -> the 45-minute reminder).
    const m = OFFSETS.find((o) => left <= o && left > o - 15)
    if (!m) continue
    const mins = Math.max(1, Math.round(left))
    const title = `${mins} মিনিট পর আপনার অ্যাপয়েন্টমেন্ট`
    const body = `${a.name}, ${bnTime(a.appt_time)} · সিরিয়াল ${a.code} · Dr. Rayhan's Dental, মতিঝিল। ১০ মিনিট আগে আসুন।`

    const channels: string[] = []
    if (a.push_subscriptions?.length) channels.push('push')
    if (a.email && emailOn) channels.push('email')
    for (const channel of channels) {
      // Claim this reminder; if another run already did, skip it.
      const { data: claim } = await db.from('reminder_log')
        .upsert({ appointment_id: a.id, minutes_before: m, channel }, { onConflict: 'appointment_id,minutes_before,channel', ignoreDuplicates: true })
        .select('id')
      if (!claim?.length) continue
      let ok = false, detail = ''
      if (channel === 'push') {
        const payload = JSON.stringify({ title, body, tag: `appt-${a.code}`, url: '/book' })
        const results = await Promise.allSettled(a.push_subscriptions.map((s: { id: string; endpoint: string; p256dh: string; auth: string }) =>
          webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 900, urgency: 'high' })
            .catch(async (e: { statusCode?: number }) => {
              if (e.statusCode === 404 || e.statusCode === 410) await db.from('push_subscriptions').delete().eq('id', s.id)
              throw e
            })))
        ok = results.some((r) => r.status === 'fulfilled')
        detail = results.map((r) => r.status === 'fulfilled' ? 'ok' : String((r.reason as { statusCode?: number })?.statusCode || r.reason)).join(',')
      } else {
        const r = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            service_id: ej.service, template_id: ej.template, user_id: ej.pub, ...(ej.priv ? { accessToken: ej.priv } : {}),
            template_params: { to_email: a.email, to_name: a.name, appt_code: a.code, minutes_left: bn(mins), appt_time: bnTime(a.appt_time), subject: title, message: body },
          }),
        })
        ok = r.ok; detail = (await r.text()).slice(0, 200)
      }
      await db.from('reminder_log').update({ ok, detail }).eq('id', claim[0].id)
      report.push({ code: a.code, m, channel, ok })
    }
  }
  return json({ ok: true, sent: report })
})
