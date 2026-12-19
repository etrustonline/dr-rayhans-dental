// Staff accounts, for the doctor only (checked with public.is_doctor() using the caller's login).
// Nobody types or sees a password here: adding a person (or "new password link") returns a
// one-time link that the doctor sends them on WhatsApp; they open it and choose their own password.
//
// POST { action: 'list' }
// POST { action: 'add', email, name, role }          -> { link }
// POST { action: 'link', user_id }                    -> { link }   (forgot password / first login)
// POST { action: 'update', user_id, role?, active?, name? }
import { createClient } from 'npm:@supabase/supabase-js@2'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })
const ROLES = ['doctor', 'reception']

function secretKey(): string {
  try {
    const keys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}')
    const k = keys.default || Object.values(keys)[0]
    if (typeof k === 'string' && k) return k
  } catch { /* fall back below */ }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
}
function publishableKey(): string {
  try {
    const keys = JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS') || '{}')
    const k = keys.default || Object.values(keys)[0]
    if (typeof k === 'string' && k) return k
  } catch { /* fall back below */ }
  return Deno.env.get('SUPABASE_ANON_KEY')!
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return json({ error: 'method' }, 405)
  const url = Deno.env.get('SUPABASE_URL')!
  const auth = req.headers.get('authorization') || ''
  const caller = createClient(url, publishableKey(), { global: { headers: { Authorization: auth } }, auth: { persistSession: false } })
  const { data: me } = await caller.auth.getUser()
  const { data: isDoctor } = await caller.rpc('is_doctor')
  if (!me?.user || !isDoctor) return json({ error: 'NOT_DOCTOR' }, 403)

  const admin = createClient(url, secretKey(), { auth: { persistSession: false } })
  let body: Record<string, unknown>
  try { body = await req.json() } catch { return json({ error: 'bad_request' }, 400) }
  const origin = String(body.origin || '').match(/^https:\/\/[a-z0-9.-]+$/i) ? String(body.origin) : 'https://drrayhansdental.e-trust.online'
  const link = async (email: string) => {
    const { data, error } = await admin.auth.admin.generateLink({ type: 'recovery', email, options: { redirectTo: `${origin}/admin` } })
    if (error) throw new Error(error.message)
    return data.properties.action_link
  }

  try {
    if (body.action === 'list') {
      const { data: staff } = await admin.from('staff').select('user_id, name, role, email, active, created_at').order('created_at')
      const out = []
      for (const s of staff || []) {
        const { data } = await admin.auth.admin.getUserById(s.user_id)
        out.push({ ...s, email: data?.user?.email || s.email, last_sign_in_at: data?.user?.last_sign_in_at || null, me: s.user_id === me.user.id })
      }
      return json({ staff: out })
    }

    if (body.action === 'add') {
      const email = String(body.email || '').trim().toLowerCase()
      const role = String(body.role || 'reception')
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ error: 'INVALID_EMAIL' }, 400)
      if (!ROLES.includes(role)) return json({ error: 'INVALID_ROLE' }, 400)
      let userId: string | null = null
      const { data: created, error } = await admin.auth.admin.createUser({ email, email_confirm: true })
      if (created?.user) userId = created.user.id
      else if (error && /already|exists|registered/i.test(error.message)) {
        for (let page = 1; page <= 10 && !userId; page++) {
          const { data: list } = await admin.auth.admin.listUsers({ page, perPage: 200 })
          userId = list?.users?.find((u) => u.email?.toLowerCase() === email)?.id || null
          if (!list?.users?.length) break
        }
      } else if (error) return json({ error: error.message }, 400)
      if (!userId) return json({ error: 'USER_NOT_FOUND' }, 400)
      const { error: sErr } = await admin.from('staff').upsert({ user_id: userId, name: String(body.name || '').slice(0, 80), role, email, active: true })
      if (sErr) return json({ error: sErr.message }, 400)
      return json({ ok: true, link: await link(email) })
    }

    if (body.action === 'link') {
      const { data } = await admin.auth.admin.getUserById(String(body.user_id || ''))
      if (!data?.user?.email) return json({ error: 'USER_NOT_FOUND' }, 404)
      const { data: s } = await admin.from('staff').select('user_id').eq('user_id', data.user.id).maybeSingle()
      if (!s) return json({ error: 'NOT_STAFF' }, 404)
      return json({ ok: true, link: await link(data.user.email) })
    }

    if (body.action === 'update') {
      const id = String(body.user_id || '')
      if (id === me.user.id && (body.active === false || (body.role && body.role !== 'doctor'))) return json({ error: 'NOT_SELF' }, 400)
      const patch: Record<string, unknown> = {}
      if (body.role !== undefined) { if (!ROLES.includes(String(body.role))) return json({ error: 'INVALID_ROLE' }, 400); patch.role = body.role }
      if (body.active !== undefined) patch.active = !!body.active
      if (body.name !== undefined) patch.name = String(body.name).slice(0, 80)
      const { error } = await admin.from('staff').update(patch).eq('user_id', id)
      if (error) return json({ error: error.message }, 400)
      return json({ ok: true })
    }
    return json({ error: 'unknown_action' }, 400)
  } catch (e) {
    return json({ error: (e as Error).message }, 500)
  }
})
