// Runs before every build (npm run build). Downloads the site photos (and the hero video)
// from photo-sources.json into public/img so the site serves its own copies.
// Photos are re-encoded as WebP, at most 1600 px wide, which cuts their size by roughly 80-90%.
// If a download or the conversion fails, the photo falls back to its original URL or file.
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'

const sourcesPath = process.env.IMG_SOURCES || new URL('../src/lib/photo-sources.json', import.meta.url)
const mapPath = process.env.IMG_MAP || new URL('../src/lib/photo-map.json', import.meta.url)
const outDir = process.env.IMG_OUT ? new URL(`file://${process.env.IMG_OUT}/`) : new URL('../public/img/', import.meta.url)

const sources = JSON.parse(await readFile(sourcesPath, 'utf8'))
await mkdir(outDir, { recursive: true })
const ext = { 'image/jpeg': 'jpg', 'image/jpg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/avif': 'avif', 'video/mp4': 'mp4' }

let sharp = null
try { sharp = (await import('sharp')).default } catch { console.warn('photos: sharp not available, keeping original formats') }

// Photos already saved in the repo (public/img) are used as they are, so the site never
// depends on the image service still being online. Only missing ones are downloaded.
const have = new Set(await readdir(outDir).catch(() => []))
const map = {}
let ok = 0, saved = 0, kept = 0
for (const [key, url] of Object.entries(sources)) {
  const local = [...have].find((f) => f.replace(/\.[a-z0-9]+$/, '') === key)
  if (local) { map[key] = `/img/${local}`; kept++; continue }
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(30000) })
    const type = (res.headers.get('content-type') || '').split(';')[0].trim()
    if (!res.ok || !ext[type]) throw new Error(`${res.status} ${type}`)
    const buf = Buffer.from(await res.arrayBuffer())
    let file = `${key}.${ext[type]}`
    let out = buf
    if (sharp && type.startsWith('image/')) {
      try {
        out = await sharp(buf).rotate().resize({ width: 1600, withoutEnlargement: true }).webp({ quality: 78 }).toBuffer()
        file = `${key}.webp`
        saved += buf.length - out.length
      } catch (e) { out = buf; console.warn(`photo ${key}: kept original (${e.message})`) }
    }
    await writeFile(new URL(file, outDir), out)
    map[key] = `/img/${file}`
    ok++
  } catch (e) {
    map[key] = url
    console.warn(`photo ${key}: kept remote URL (${e.message})`)
  }
}
await writeFile(mapPath, JSON.stringify(map, null, 2) + '\n')
console.log(`photos: ${kept} already in the repo, ${ok} downloaded, ${Object.keys(sources).length - kept - ok} kept as remote links, ${(saved / 1048576).toFixed(1)} MB smaller as WebP`)
