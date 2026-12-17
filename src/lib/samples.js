// Illustrated sample before/after pairs, shown (clearly marked "Sample") until the
// clinic uploads real cases from the admin panel. These are drawings, not patient photos.

function smile({ tone, gumTone = '#F48FB1', crooked = 0, gap = false, stains = 0, chip = false, sparkle = false, bg }) {
  const teethTop = []
  const teethBot = []
  const n = 6
  for (let i = 0; i < n; i++) {
    const w = i === 2 || i === 3 ? 62 : i === 1 || i === 4 ? 54 : 46
    teethTop.push(w)
    teethBot.push(w - 8)
  }
  let x = 400 - teethTop.reduce((a, b) => a + b + 4, 0) / 2
  let top = ''
  teethTop.forEach((w, i) => {
    const tilt = crooked ? ((i % 2 ? 1 : -1) * crooked * (i === 2 ? 1.6 : 1)) : 0
    const dy = crooked ? ((i * 7) % 3) * crooked * 2 : 0
    if (gap && i === 3) x += 16
    const h = i === 2 || i === 3 ? 96 : 84
    const stain = stains && (i + stains) % 3 === 0
    top += `<g transform="rotate(${tilt} ${x + w / 2} 230)"><rect x="${x}" y="${190 + dy}" width="${w}" height="${h}" rx="18" fill="${tone}" stroke="#d9cfc0" stroke-width="2"/>`
    if (stain) top += `<rect x="${x + 6}" y="${236 + dy}" width="${w - 12}" height="${h - 52}" rx="12" fill="#b08a4e" opacity=".45"/>`
    if (chip && i === 4) top += `<path d="M${x + w - 20} ${190 + dy + h} l20 -26 v26z" fill="#7a2d45"/>`
    top += `<rect x="${x + 8}" y="${200 + dy}" width="${w * 0.22}" height="${h * 0.5}" rx="6" fill="#fff" opacity=".55"/></g>`
    x += w + 4
  })
  x = 400 - teethBot.reduce((a, b) => a + b + 4, 0) / 2
  let bot = ''
  teethBot.forEach((w, i) => {
    const tilt = crooked ? ((i % 2 ? -1 : 1) * crooked * 0.8) : 0
    bot += `<g transform="rotate(${tilt} ${x + w / 2} 330)"><rect x="${x}" y="${300}" width="${w}" height="70" rx="16" fill="${tone}" stroke="#d9cfc0" stroke-width="2"/>`
    if (stains && (i + 1) % 2 === 0) bot += `<rect x="${x + 6}" y="312" width="${w - 12}" height="30" rx="10" fill="#9c7a42" opacity=".4"/>`
    bot += `</g>`
    x += w + 4
  })
  const sp = sparkle
    ? `<g fill="#fff"><path d="M560 180 l8 22 22 8 -22 8 -8 22 -8 -22 -22 -8 22 -8z"/><path d="M250 330 l5 14 14 5 -14 5 -5 14 -5 -14 -14 -5 14 -5z"/><path d="M520 350 l4 10 10 4 -10 4 -4 10 -4 -10 -10 -4 10 -4z"/></g>`
    : ''
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 520">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${bg[0]}"/><stop offset="1" stop-color="${bg[1]}"/></linearGradient></defs>
<rect width="800" height="520" fill="url(#g)"/>
<path d="M120 260 C200 120 600 120 680 260 C600 430 200 430 120 260Z" fill="#c2185b"/>
<path d="M150 262 C230 150 570 150 650 262 C570 400 230 400 150 262Z" fill="#5b1630"/>
<path d="M170 200 C260 170 540 170 630 200 L630 230 C540 210 260 210 170 230Z" fill="${gumTone}"/>
<path d="M190 372 C280 396 520 396 610 372 L610 350 C520 372 280 372 190 350Z" fill="${gumTone}"/>
${top}${bot}${sp}
</svg>`
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
}

export const SAMPLE_STORIES = [
  {
    title: 'Scaling & Polishing',
    body: 'নমুনা: দাগ ও পাথর জমে থাকা দাঁত স্কেলিং ও পলিশিংয়ের পর পরিষ্কার ও উজ্জ্বল। (Sample illustration — replace with a real case from the admin panel.)',
    category: 'scaling',
    before_url: smile({ tone: '#e8d39a', stains: 1, gumTone: '#e57391', bg: ['#fde7ef', '#f8bbd0'] }),
    after_url: smile({ tone: '#fbfdff', sparkle: true, bg: ['#e3f2fd', '#90caf9'] }),
    published: true,
    is_sample: true,
  },
  {
    title: 'Orthodontic Alignment',
    body: 'নমুনা: আঁকাবাঁকা দাঁত ব্রেসের মাধ্যমে সোজা ও সুশৃঙ্খল। (Sample illustration — replace with a real case from the admin panel.)',
    category: 'ortho',
    before_url: smile({ tone: '#f3ead2', crooked: 7, gap: true, bg: ['#fde7ef', '#f8bbd0'] }),
    after_url: smile({ tone: '#fbfdff', sparkle: true, bg: ['#e3f2fd', '#90caf9'] }),
    published: true,
    is_sample: true,
  },
  {
    title: 'Chipped Tooth Repair',
    body: 'নমুনা: ভাঙা দাঁত দাঁতের রঙের ফিলিং দিয়ে আগের মতো। (Sample illustration — replace with a real case from the admin panel.)',
    category: 'filling',
    before_url: smile({ tone: '#f1e6cc', chip: true, stains: 2, bg: ['#fde7ef', '#f8bbd0'] }),
    after_url: smile({ tone: '#fbfdff', sparkle: true, bg: ['#e3f2fd', '#90caf9'] }),
    published: true,
    is_sample: true,
  },
]
