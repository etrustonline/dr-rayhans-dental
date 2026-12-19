// Used by the nightly backup: downloads every file in the private "reports" bucket into ./reports.
// Needs SUPABASE_URL and SUPABASE_SECRET_KEY (a secret / service-role key) in the environment.
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'

const url = process.env.SUPABASE_URL
const key = process.env.SUPABASE_SECRET_KEY
if (!url || !key) { console.log('reports: SUPABASE_URL or SUPABASE_SECRET_KEY not set, skipping report files'); process.exit(0) }
const headers = { apikey: key, Authorization: `Bearer ${key}` }

async function list(prefix) {
  const out = []
  for (let offset = 0; ; offset += 1000) {
    const r = await fetch(`${url}/storage/v1/object/list/reports`, { method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify({ prefix, limit: 1000, offset }) })
    if (!r.ok) throw new Error(`list ${prefix}: ${r.status}`)
    const items = await r.json()
    out.push(...items)
    if (items.length < 1000) return out
  }
}

let n = 0
for (const folder of await list('')) {
  if (folder.id) continue // files sit inside one folder per patient
  for (const f of await list(`${folder.name}/`)) {
    if (!f.id) continue
    const path = `${folder.name}/${f.name}`
    const r = await fetch(`${url}/storage/v1/object/reports/${path}`, { headers })
    if (!r.ok) throw new Error(`get ${path}: ${r.status}`)
    await mkdir(dirname(`reports/${path}`), { recursive: true })
    await writeFile(`reports/${path}`, Buffer.from(await r.arrayBuffer()))
    n++
  }
}
console.log(`reports: ${n} files`)
