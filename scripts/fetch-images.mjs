// Runs before every build (npm run build). Downloads the site photos (and the hero video) from
// photo-sources.json into public/img so the site serves its own copies.
// If a download fails, the photo falls back to its original URL.
import { mkdir, readFile, writeFile } from 'node:fs/promises'

const sources = JSON.parse(await readFile(new URL('../src/lib/photo-sources.json', import.meta.url), 'utf8'))
const outDir = new URL('../public/img/', import.meta.url)
await mkdir(outDir, { recursive: true })
const ext = { 'image/jpeg': 'jpg', 'image/jpg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/avif': 'avif', 'video/mp4': 'mp4' }

const map = {}
let ok = 0
for (const [key, url] of Object.entries(sources)) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(25000) })
    const type = (res.headers.get('content-type') || '').split(';')[0].trim()
    if (!res.ok || !ext[type]) throw new Error(`${res.status} ${type}`)
    const file = `${key}.${ext[type]}`
    await writeFile(new URL(file, outDir), Buffer.from(await res.arrayBuffer()))
    map[key] = `/img/${file}`
    ok++
  } catch (e) {
    map[key] = url
    console.warn(`photo ${key}: kept remote URL (${e.message})`)
  }
}
await writeFile(new URL('../src/lib/photo-map.json', import.meta.url), JSON.stringify(map, null, 2) + '\n')
console.log(`photos: ${ok}/${Object.keys(sources).length} saved to public/img`)
