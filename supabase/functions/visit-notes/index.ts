// Doctor records the patient talking; Gemini lists the main problems (chief complaints).
// Staff only (checked with public.is_staff() using the caller's login). The audio is sent to
// Gemini once and never stored. Secrets: GEMINI_API_KEY (required), GEMINI_MODEL (optional).
import { createClient } from 'npm:@supabase/supabase-js@2'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })
const MAX_BYTES = 15 * 1024 * 1024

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

  const auth = req.headers.get('Authorization') || ''
  let anon = Deno.env.get('SUPABASE_ANON_KEY') || ''
  if (!anon) { try { const k = JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS') || '{}'); anon = String(k.default || Object.values(k)[0] || '') } catch { /* none */ } }
  const user = createClient(Deno.env.get('SUPABASE_URL')!, anon, { global: { headers: { Authorization: auth } }, auth: { persistSession: false } })
  const { data: staff, error: staffErr } = await user.rpc('is_staff')
  if (staffErr || staff !== true) return json({ error: 'শুধু ক্লিনিকের স্টাফ এটা ব্যবহার করতে পারবেন।' }, 403)

  const key = Deno.env.get('GEMINI_API_KEY')
  if (!key) return json({ error: 'NOT_CONFIGURED' }, 503)
  const model = Deno.env.get('GEMINI_MODEL') || 'gemini-3.8-flash'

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
