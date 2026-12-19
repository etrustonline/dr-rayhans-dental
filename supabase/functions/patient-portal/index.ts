// The patient's own page: prescriptions, tests the doctor asked for, and test reports.
// Opened with the patient's QR link (/p/<token>) + last 4 digits of their mobile, or with the
// old patient ID + full mobile number. Wrong tries are limited in the database (portal_open).
//
// POST JSON  { token | code, digits }                         -> { patient, prescriptions, reports[] with short-lived links }
// POST form  token|code, digits, file, test_name, prescription_id -> uploads one report (photo or PDF)
// Report files live in the private "reports" bucket; links expire after an hour.
import { createClient } from 'npm:@supabase/supabase-js@2'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })
const TYPES: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf' }
const MAX_BYTES = 10 * 1024 * 1024

function secretKey(): string {
  try {
    const keys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}')
    const k = keys.default || Object.values(keys)[0]
    if (typeof k === 'string' && k) return k
  } catch { /* fall back below */ }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
}
const clientIp = (req: Request) =>
  req.headers.get('cf-connecting-ip') || (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown'

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return json({ error: 'method' }, 405)
  const db = createClient(Deno.env.get('SUPABASE_URL')!, secretKey(), { auth: { persistSession: false } })

  const isForm = (req.headers.get('content-type') || '').startsWith('multipart/form-data')
  let body: Record<string, unknown> = {}
  let form: FormData | null = null
  try {
    if (isForm) { form = await req.formData(); body = Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === 'string')) }
    else body = await req.json()
  } catch { return json({ error: 'bad_request' }, 400) }

  const { data: patientId, error: openErr } = await db.rpc('portal_open', {
    p_token: String(body.token || ''), p_code: String(body.code || ''), p_digits: String(body.digits || ''), p_ip: clientIp(req),
  })
  if (openErr) return json({ error: /RATE_LIMIT/.test(openErr.message) ? 'RATE_LIMIT' : 'server' }, /RATE_LIMIT/.test(openErr.message) ? 429 : 500)
  if (!patientId) return json({ error: 'NOT_FOUND' }, 404)

  if (form) {
    const file = form.get('file')
    if (!(file instanceof File)) return json({ error: 'NO_FILE' }, 400)
    const ext = TYPES[file.type]
    if (!ext) return json({ error: 'BAD_TYPE' }, 400)
    if (file.size > MAX_BYTES) return json({ error: 'TOO_BIG' }, 400)
    const { error: limitErr } = await db.rpc('rate_check', { p_bucket: 'report-upload', p_key: patientId, p_max: 20, p_window: '1 day' })
    if (limitErr) return json({ error: 'RATE_LIMIT' }, 429)
    // Only link to one of this patient's own prescriptions.
    let rxId: string | null = String(body.prescription_id || '') || null
    if (rxId) {
      const { data: rx } = await db.from('prescriptions').select('id').eq('id', rxId).eq('patient_id', patientId).maybeSingle()
      if (!rx) rxId = null
    }
    const path = `${patientId}/${crypto.randomUUID()}.${ext}`
    const { error: upErr } = await db.storage.from('reports').upload(path, file, { contentType: file.type, upsert: false })
    if (upErr) return json({ error: 'UPLOAD_FAILED' }, 500)
    const { error: rowErr } = await db.from('test_reports').insert({
      patient_id: patientId, prescription_id: rxId, test_name: String(body.test_name || '').slice(0, 120),
      note: String(body.note || '').slice(0, 500), file_path: path, mime: file.type, size_bytes: file.size, source: 'patient', created_by: null,
    })
    if (rowErr) { await db.storage.from('reports').remove([path]); return json({ error: 'SAVE_FAILED' }, 500) }
    return json({ ok: true })
  }

  const { data, error } = await db.rpc('portal_data', { p_patient: patientId })
  if (error || !data) return json({ error: 'server' }, 500)
  const reports = data.reports || []
  if (reports.length) {
    const { data: signed } = await db.storage.from('reports').createSignedUrls(reports.map((r: { file_path: string }) => r.file_path), 3600)
    const byPath = new Map((signed || []).map((s) => [s.path, s.signedUrl]))
    for (const r of reports) { r.url = byPath.get(r.file_path) || null; delete r.file_path }
  }
  const { data: settings } = await db.from('clinic_settings').select('data').eq('id', 1).maybeSingle()
  return json({ ...data, reports, review_url: settings?.data?.googleReviewUrl || null })
})
