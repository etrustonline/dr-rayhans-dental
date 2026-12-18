// The clinic's medicine list lives in the database (table `medicines`).
// The first time staff open it, it is filled with the starting list: common dental
// generics plus Bangladesh brands collected from MedEx (medex.com.bd). After that the
// doctor owns the list: add, edit, hide, star favourites and set default doses.
import { db } from './db'
import { MEDICINES } from './medicines'

let cache = null
let loading = null
const listeners = new Set()

const emit = () => listeners.forEach((fn) => fn(cache))
export const onMedicines = (fn) => { listeners.add(fn); return () => listeners.delete(fn) }

async function seedIfEmpty(rows) {
  if (rows.length) return rows
  const settings = await db.getSettings().catch(() => null)
  if (settings?.medicines_seeded) return rows
  const { default: seed } = await import('./medicine-seed.json')
  const base = MEDICINES.map((m) => ({ form: m.form, brand: m.brand, generic: m.generic, strength: m.strength, company: m.company, source: m.brand ? 'medex' : 'base' }))
  const custom = (settings?.custom_medicines || []).map((m) => ({ form: m.form || '', brand: m.brand || '', generic: m.generic || '', strength: m.strength || '', company: m.company || '', source: 'custom' }))
  const key = (m) => `${m.form}|${m.brand}|${m.strength}|${m.generic}`.toLowerCase()
  const seen = new Set()
  const all = [...custom, ...base, ...seed.map((m) => ({ ...m, source: 'medex' }))].filter((m) => !seen.has(key(m)) && seen.add(key(m)))
  const added = await db.addMedicines(all)
  if (settings) await db.saveSettings({ ...settings, medicines_seeded: true }).catch(() => {})
  return added
}

export async function loadMedicines(force = false) {
  if (cache && !force) return cache
  if (loading && !force) return loading
  loading = db.listMedicines()
    .then(seedIfEmpty)
    .then((rows) => { cache = rows; loading = null; emit(); return rows })
    .catch((e) => { loading = null; throw e })
  return loading
}

export function setCache(rows) { cache = rows; emit() }
export const getCache = () => cache

// Fallback for the prescription search when the list cannot be loaded.
export const FALLBACK = MEDICINES

const hay = (m) => `${m.brand} ${m.generic} ${m.company} ${m.form} ${m.strength}`.toLowerCase()

// Favourites first, then names that start with the query, then the rest.
export function searchList(list, q, limit = 10) {
  const k = q.trim().toLowerCase()
  if (k.length < 2) return []
  const words = k.split(/\s+/)
  const hit = list.filter((m) => !m.hidden && words.every((w) => hay(m).includes(w)))
  const rank = (m) => (m.favorite ? 0 : 2) + ((m.brand || m.generic).toLowerCase().startsWith(words[0]) ? 0 : 1)
  hit.sort((a, b) => rank(a) - rank(b) || (a.brand || a.generic).localeCompare(b.brand || b.generic))
  return hit.slice(0, limit)
}
