// Writes public/sitemap.xml before every build from the site's own page list.
import { writeFile } from 'node:fs/promises'
import { PROBLEMS, SERVICES } from '../src/site/content.js'

const SITE = 'https://drrayhansdental.e-trust.online'
const today = new Date().toISOString().slice(0, 10)
const paths = ['/', '/services', '/problems', '/doctors', '/kids', '/stories', '/contact', '/book', '/queue', '/portal', '/my-booking', '/privacy',
  ...SERVICES.map((s) => `/services/${s.slug}`), ...PROBLEMS.map((p) => `/problems/${p.slug}`)]
const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${paths.map((p) => `  <url><loc>${SITE}${p}</loc><lastmod>${today}</lastmod><priority>${p === '/' ? '1.0' : p.split('/').length > 2 ? '0.6' : '0.8'}</priority></url>`).join('\n')}
</urlset>
`
await writeFile(new URL('../public/sitemap.xml', import.meta.url), xml)
console.log(`sitemap: ${paths.length} pages`)
