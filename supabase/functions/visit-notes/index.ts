// Doctor records the patient talking; Gemini lists the main problems (chief complaints).
// Staff only (checked with public.is_staff() using the caller's login). The audio is sent to
// Gemini once and never stored. Secrets: GEMINI_API_KEY (or any secret whose name contains "gemini"), GEMINI_MODEL (optional).
import { createClient } from 'npm:@supabase/supabase-js@2'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })
const MAX_BYTES = 15 * 1024 * 1024
// The key may have been saved under another name (e.g. "Dr Rayhan Gemini Api"): take the first secret with "gemini" in its name.
function geminiKey(): string {
  const env = Deno.env.toObject()
  if (env.GEMINI_API_KEY) return env.GEMINI_API_KEY
  const name = Object.keys(env).find((n) => /gemini/i.test(n) && !/model/i.test(n))
  return name ? String(env[name]).trim() : ''
}

const PROMPT = `You are helping a dentist at a dental clinic in Dhaka, Bangladesh.
The audio is a conversation in the chamber: mostly the patient (or a parent) describing their problem, sometimes the doctor asking questions.
Speech is usually Bangla, sometimes mixed with English words.

Return JSON with:
- "problems": the patient's main problems as short, clear Bangla points, one problem per item, most important first.
  Keep the useful details the patient said: which tooth or side (upper/lower, left/right, front/back), how long, type of pain,
  what makes it worse (cold, hot, sweet, chewing, night), swelling, bleeding, bad smell, loose or broken tooth, earlier treatment,
  and any medicine they are taking or illness/allergy they mention (diabetes, BP, pregnancy, allergy) as its own item.
  Do not add anything the patient did not say. Do not diagnose. Do not include greetings or small talk. Maximum 10 items.
- "transcript": a faithful Bangla transcript of what was said (short, no timestamps).
If nothing about a dental or health problem was said, return an empty "problems" list.`

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return json({ error: 'method' }, 405)

  // Health check for the clinic's own server (needs the cron secret): is the Gemini key set and the model reachable?
  const probe = req.headers.get('x-health')
  if (probe) {
    let sk = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || ''
    try { const k = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}'); sk = String(k.default || Object.values(k)[0] || sk) } catch { /* keep */ }
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, sk, { auth: { persistSession: false } })
    const { data: cfg } = await admin.rpc('reminder_config')
    if (!cfg || probe !== cfg.reminder_cron_secret) return json({ error: 'forbidden' }, 403)
    const gk = geminiKey()
    const model = Deno.env.get('GEMINI_MODEL') || 'gemini-3.8-flash'
    if (!gk) return json({ key: false, model })
    const m = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}`, { headers: { 'x-goog-api-key': gk } })
    const mb = await m.json().catch(() => ({}))
    let flash: string[] = []
    if (!m.ok) {
      const l = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', { headers: { 'x-goog-api-key': gk } })
      const lb = await l.json().catch(() => ({}))
      flash = (lb.models || []).map((x: { name: string }) => x.name).filter((n: string) => /flash/.test(n) && !/tts|live|image|embed/.test(n)).slice(0, 30)
    }
    return json({ key: true, keyLength: gk.length, model, modelStatus: m.status, modelName: mb.name || null, error: m.ok ? null : (mb.error?.message || '').slice(0, 200), flashModels: flash })
  }

  const auth = req.headers.get('Authorization') || ''
  let anon = Deno.env.get('SUPABASE_ANON_KEY') || ''
  if (!anon) { try { const k = JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS') || '{}'); anon = String(k.default || Object.values(k)[0] || '') } catch { /* none */ } }
  const user = createClient(Deno.env.get('SUPABASE_URL')!, anon, { global: { headers: { Authorization: auth } }, auth: { persistSession: false } })
  const { data: staff, error: staffErr } = await user.rpc('is_staff')
  if (staffErr || staff !== true) return json({ error: 'শুধু ক্লিনিকের স্টাফ এটা ব্যবহার করতে পারবেন।' }, 403)

  const key = geminiKey()
  if (!key) return json({ error: 'NOT_CONFIGURED' }, 503)
  const model = Deno.env.get('GEMINI_MODEL') || 'gemini-3.8-flash'

  // Text mode: Banglish (Bangla typed in English letters, often with English words) -> proper Bangla + English.
  if ((req.headers.get('content-type') || '').includes('application/json')) {
    const { text = '', draft = '', kind = 'advice' } = await req.json().catch(() => ({}))
    const t = String(text).slice(0, 1500).trim()
    if (!t) return json({ bn: '', en: '' })
    const prompt = `A dentist in Dhaka typed this ${kind === 'complaint' ? "note about the patient's problem" : kind === 'treatment' ? 'note of the treatment done today' : kind === 'report' ? "note about the patient's test report (lab result or X-ray)" : kind === 'note' ? 'short clinical note' : 'advice for the patient'} in Banglish
(Bangla written with English letters, often mixed with English words such as medicine, time to time, tablet, brush).
Rewrite it as natural, correct Bangla in Bangla script, the way a Bangladeshi doctor writes on a prescription,
and give a short, plain English translation. Keep every number, dose, medicine name and tooth number exactly.
Do not add, remove or soften any instruction. If a line is already Bangla, keep its meaning.
A rough letter-by-letter conversion is given only as a hint; it may be wrong.
Text: ${t}
Hint: ${String(draft).slice(0, 1500)}`
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.1, responseMimeType: 'application/json',
          responseSchema: { type: 'OBJECT', properties: { bn: { type: 'STRING' }, en: { type: 'STRING' } }, required: ['bn', 'en'] } },
      }),
    })
    const body = await r.json().catch(() => ({}))
    if (!r.ok) { console.error('gemini text', r.status, JSON.stringify(body).slice(0, 300)); return json({ error: `AI (${r.status})` }, 502) }
    let out: { bn?: unknown; en?: unknown } = {}
    try { out = JSON.parse(body?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text || '').join('') || '{}') } catch { /* empty */ }
    return json({ bn: String(out.bn || '').trim().slice(0, 2000), en: String(out.en || '').trim().slice(0, 2000) })
  }

  const mime = (req.headers.get('content-type') || 'audio/webm').split(';')[0].trim()
  if (!mime.startsWith('audio/')) return json({ error: 'অডিও পাওয়া যায়নি।' }, 400)
  const buf = new Uint8Array(await req.arrayBuffer())
  if (buf.length < 2000) return json({ error: 'রেকর্ডিং খুব ছোট।' }, 400)
  if (buf.length > MAX_BYTES) return json({ error: 'রেকর্ডিং খুব বড় (১০ মিনিটের কম রাখুন)।' }, 413)

  let bin = ''
  for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000))
  const data = btoa(bin)

  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      contents: [{ parts: [{ text: PROMPT }, { inlineData: { mimeType: mime, data } }] }],
      generationConfig: {
        temperature: 0.2,
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'OBJECT',
          properties: { problems: { type: 'ARRAY', items: { type: 'STRING' } }, transcript: { type: 'STRING' } },
          required: ['problems', 'transcript'],
        },
      },
    }),
  })
  const body = await r.json().catch(() => ({}))
  if (!r.ok) {
    console.error('gemini', r.status, JSON.stringify(body).slice(0, 500))
    return json({ error: `AI সার্ভিস উত্তর দেয়নি (${r.status})` }, 502)
  }
  const text = body?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text || '').join('') || '{}'
  let out: { problems?: unknown; transcript?: unknown } = {}
  try { out = JSON.parse(text) } catch { /* fall through */ }
  const problems = Array.isArray(out.problems) ? out.problems.map((x) => String(x).trim()).filter(Boolean).slice(0, 10) : []
  return json({ problems, transcript: typeof out.transcript === 'string' ? out.transcript.slice(0, 6000) : '' })
})
