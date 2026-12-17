// Sends the booking-confirmation SMS through BulkSMSBD (bulksmsbd.net).
// Called by the website right after a booking. It only texts the phone number stored
// on a booking made in the last 10 minutes, once — so it cannot be used to spam others.
//
// Secrets (Supabase → Edge Functions → Secrets):
//   BULKSMSBD_API_KEY, BULKSMSBD_SENDER_ID
import { createClient } from 'npm:@supabase/supabase-js@2'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'apikey, content-type, authorization, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

function secretKey(): string {
  const keys = Deno.env.get('SUPABASE_SECRET_KEYS')
  if (keys) return JSON.parse(keys)['default']
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
}

const bnDigits = (s: string) => s.replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[Number(d)])
function bnTime(hhmm: string) {
  const [h, m] = hhmm.split(':').map(Number)
  const part = h < 12 ? 'সকাল' : h < 15 ? 'দুপুর' : h < 18 ? 'বিকাল' : h < 20 ? 'সন্ধ্যা' : 'রাত'
  return bnDigits(`${part} ${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')}`)
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'method' }, 405)
  try {
    const { appointment_code } = await req.json()
    if (typeof appointment_code !== 'string' || !/^AP-\d+$/.test(appointment_code)) return json({ error: 'bad code' }, 400)

    const apiKey = Deno.env.get('BULKSMSBD_API_KEY')
    const sender = Deno.env.get('BULKSMSBD_SENDER_ID')
    if (!apiKey || !sender) return json({ error: 'sms not configured' }, 503)

    const db = createClient(Deno.env.get('SUPABASE_URL')!, secretKey())
    const { data: a } = await db.from('appointments').select('*').eq('code', appointment_code).maybeSingle()
    if (!a) return json({ error: 'not found' }, 404)
    if (a.sms_sent_at) return json({ ok: true, already: true })
    if (Date.now() - new Date(a.created_at).getTime() > 10 * 60 * 1000) return json({ error: 'too old' }, 400)

    const [y, mo, d] = a.appt_date.split('-')
    const msg = `Dr. Rayhan's Dental: ${a.name}, আপনার অ্যাপয়েন্টমেন্ট ${a.code} নিশ্চিত। ${bnDigits(`${d}/${mo}/${y}`)}, ${bnTime(a.appt_time)}। ১০ মিনিট আগে আসুন। 01927873271`

    const url = new URL('https://bulksmsbd.net/api/smsapi')
    url.searchParams.set('api_key', apiKey)
    url.searchParams.set('type', 'text')
    url.searchParams.set('number', String(a.phone).replace(/\D/g, ''))
    url.searchParams.set('senderid', sender)
    url.searchParams.set('message', msg)
    const r = await fetch(url, { method: 'POST' })
    const body = await r.text()

    await db.from('appointments').update({ sms_sent_at: new Date().toISOString() }).eq('id', a.id)
    return json({ ok: r.ok, provider: body.slice(0, 200) })
  } catch (e) {
    return json({ error: String(e) }, 500)
  }
})
