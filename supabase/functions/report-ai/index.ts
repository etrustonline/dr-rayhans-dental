// Reads one test report (photo or PDF) with Gemini and saves a draft for the doctor on that report:
// lab reports -> each value with high/low marked; X-rays -> a careful description of what may be visible.
// It is only a draft: staff see it in the clinic panel, the doctor checks it and ticks "দেখেছি".
// It never goes to the patient's page. Staff only (public.is_staff() with the caller's login).
//
// POST { id, force? }  -> { kind, quality, summary, findings, at } or { error }
import { createClient } from 'npm:@supabase/supabase-js@2'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })

function envKey(name: string, fallback: string): string {
  try {
    const keys = JSON.parse(Deno.env.get(name) || '{}')
    const k = keys.default || Object.values(keys)[0]
    if (typeof k === 'string' && k) return k
  } catch { /* fall back below */ }
  return Deno.env.get(fallback) || ''
}
function geminiKey(): string {
  const env = Deno.env.toObject()
  if (env.GEMINI_API_KEY) return env.GEMINI_API_KEY
  const name = Object.keys(env).find((n) => /gemini/i.test(n) && !/model/i.test(n))
  return name ? String(env[name]).trim() : ''
}

const PROMPT = (testName: string) => `You are assisting a dentist in Dhaka, Bangladesh. The file is a patient's test report${testName ? ` (staff labelled it "${testName}")` : ''}:
either a printed lab report, a dental/medical X-ray (OPG, IOPA, CBCT slice, chest X-ray), or something else.
Your answer is a DRAFT for the dentist only. The dentist decides; never give a final diagnosis or treatment.

Return JSON:
- "kind": "lab" for a lab report, "xray" for any radiograph, "other" for anything else, "unreadable" if the image is too blurred, dark or cut off to read.
- "quality": "good" or "poor" (poor = blurred, glare, tilted, cut off; say why in the summary).
- "findings": for "lab": one item per test value printed on the report:
    name (as printed), value, unit, range (reference range as printed, or ""), flag ("high", "low", "normal", or "unknown" if no range is printed),
    note_bn: empty, or a few Bangla words only when the value is out of range.
  Copy numbers exactly as printed; never guess a number you cannot read (then use value "" and flag "unknown").
  For "xray": one item per thing worth the dentist's attention: name = tooth number in FDI notation or area (e.g. "46", "lower left molar region"),
    value = "", unit = "", range = "", flag = "abnormal" or "normal", note_bn = what may be visible, in plain Bangla, with words like "সম্ভাব্য" / "মনে হচ্ছে".
  For "other" / "unreadable": an empty list.
- "summary_bn": 2 to 5 short Bangla lines for the dentist. For lab: name the out-of-range values first (e.g. "রক্তে সুগার বেশি: RBS 11.2 mmol/L (স্বাভাবিক < 7.8)"),
  then say if everything else is in range. For xray: the main things that may be visible, clearly marked as possible, and end with
  "নিশ্চিত হতে ডাক্তার নিজে এক্স-রে দেখবেন।". If quality is poor, say which part could not be read.
Do not include the patient's name, phone or any ID in your answer.`

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return json({ error: 'method' }, 405)
  const url = Deno.env.get('SUPABASE_URL')!
  const caller = createClient(url, envKey('SUPABASE_PUBLISHABLE_KEYS', 'SUPABASE_ANON_KEY'), {
    global: { headers: { Authorization: req.headers.get('authorization') || '' } }, auth: { persistSession: false },
  })
  const [{ data: me }, { data: staff }] = await Promise.all([caller.auth.getUser(), caller.rpc('is_staff')])
  if (!me?.user || staff !== true) return json({ error: 'NOT_STAFF' }, 403)

  const { id = '', force = false } = await req.json().catch(() => ({}))
  if (!/^[0-9a-f-]{36}$/i.test(String(id))) return json({ error: 'bad_request' }, 400)
  const admin = createClient(url, envKey('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } })
  const { data: rep } = await admin.from('test_reports').select('id, file_path, mime, test_name, ai_kind, ai_summary, ai_findings, ai_quality, ai_at').eq('id', id).maybeSingle()
  if (!rep) return json({ error: 'NOT_FOUND' }, 404)
  const result = (r: typeof rep) => ({ kind: r.ai_kind, quality: r.ai_quality, summary: r.ai_summary, findings: r.ai_findings || [], at: r.ai_at })
  if (rep.ai_at && !force) return json(result(rep))

  const { error: limitErr } = await admin.rpc('rate_check', { p_bucket: 'report-ai', p_key: me.user.id, p_max: 60, p_window: '1 hour' })
  if (limitErr) return json({ error: 'RATE_LIMIT' }, 429)
  const key = geminiKey()
  if (!key) return json({ error: 'NOT_CONFIGURED' }, 503)
  const model = Deno.env.get('GEMINI_MODEL') || 'gemini-3.8-flash'

  const fail = async (msg: string, status: number) => {
    await admin.from('test_reports').update({ ai_error: msg.slice(0, 300) }).eq('id', id)
    return json({ error: msg }, status)
  }
  const { data: blob, error: dlErr } = await admin.storage.from('reports').download(rep.file_path)
  if (dlErr || !blob) return fail('FILE_MISSING', 404)
  const buf = new Uint8Array(await blob.arrayBuffer())
  let bin = ''
  for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000))

  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      contents: [{ parts: [{ text: PROMPT(String(rep.test_name || '').slice(0, 120)) }, { inlineData: { mimeType: rep.mime, data: btoa(bin) } }] }],
      generationConfig: {
        temperature: 0.1,
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'OBJECT',
          properties: {
            kind: { type: 'STRING', enum: ['lab', 'xray', 'other', 'unreadable'] },
            quality: { type: 'STRING', enum: ['good', 'poor'] },
            summary_bn: { type: 'STRING' },
            findings: {
              type: 'ARRAY',
              items: {
                type: 'OBJECT',
                properties: {
                  name: { type: 'STRING' }, value: { type: 'STRING' }, unit: { type: 'STRING' }, range: { type: 'STRING' },
                  flag: { type: 'STRING', enum: ['high', 'low', 'normal', 'abnormal', 'unknown'] }, note_bn: { type: 'STRING' },
                },
                required: ['name', 'value', 'flag'],
              },
            },
          },
          required: ['kind', 'quality', 'summary_bn', 'findings'],
        },
      },
    }),
  })
  const body = await r.json().catch(() => ({}))
  if (!r.ok) { console.error('gemini', r.status, JSON.stringify(body).slice(0, 300)); return fail(`AI (${r.status})`, 502) }
  // deno-lint-ignore no-explicit-any
  let out: any = {}
  try { out = JSON.parse(body?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text || '').join('') || '{}') } catch { /* empty */ }
  const kinds = ['lab', 'xray', 'other', 'unreadable']
  const flags = ['high', 'low', 'normal', 'abnormal', 'unknown']
  const s = (v: unknown, n: number) => String(v ?? '').trim().slice(0, n)
  const findings = (Array.isArray(out.findings) ? out.findings : []).slice(0, 60).map((f: Record<string, unknown>) => ({
    name: s(f.name, 80), value: s(f.value, 40), unit: s(f.unit, 30), range: s(f.range, 60),
    flag: flags.includes(String(f.flag)) ? f.flag : 'unknown', note: s(f.note_bn, 200),
  })).filter((f: { name: string }) => f.name)
  const row = {
    ai_kind: kinds.includes(out.kind) ? out.kind : 'other',
    ai_quality: out.quality === 'poor' ? 'poor' : 'good',
    ai_summary: s(out.summary_bn, 1500),
    ai_findings: findings,
    ai_at: new Date().toISOString(),
    ai_error: null,
  }
  const { data: saved, error: saveErr } = await admin.from('test_reports').update(row).eq('id', id)
    .select('id, ai_kind, ai_summary, ai_findings, ai_quality, ai_at').single()
  if (saveErr || !saved) return json({ error: 'SAVE_FAILED' }, 500)
  return json(result({ ...rep, ...saved }))
})
