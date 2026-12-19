// Tests the doctor asked for on a prescription, and which of them still have no report.
export const testsOf = (rx) => String(rx?.investigations || '').split('\n').map((x) => x.replace(/^[\s•\-\d.)]+/, '').trim()).filter(Boolean)

const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9\u0980-\u09ff]/g, '')
const day = (v) => String(v || '').slice(0, 10)

// A test counts as done when a report with a matching name came for that prescription or after its visit date.
export function pendingTests(rx, reports = []) {
  if (!rx) return []
  const since = reports.filter((r) => r.prescription_id === rx.id || day(r.created_at) >= day(rx.visit_date || rx.created_at))
  return testsOf(rx).filter((t) => {
    const b = norm(t)
    return !since.some((r) => { const a = norm(r.test_name); return a && b && (a.includes(b) || b.includes(a)) })
  })
}

// Latest prescription per patient from a list sorted newest first.
export function latestByPatient(rxs) {
  const out = new Map()
  for (const r of rxs) if (!out.has(r.patient_id)) out.set(r.patient_id, r)
  return out
}

// Photos of paper reports and X-ray films come out grey and dull. Stretch the brightness so the
// darkest bit becomes black and the brightest 1% white (same mapping on all colours, so nothing is
// recoloured), and keep a size that still reads small print. Nothing is cut off.
export async function cleanReportImage(file, maxSide = 2200) {
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url })
    const scale = Math.min(1, maxSide / Math.max(img.width, img.height))
    const c = document.createElement('canvas')
    c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale)
    const ctx = c.getContext('2d', { willReadFrequently: true })
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height)
    ctx.drawImage(img, 0, 0, c.width, c.height)
    try {
      const data = ctx.getImageData(0, 0, c.width, c.height)
      const px = data.data
      const hist = new Uint32Array(256)
      for (let i = 0; i < px.length; i += 4) hist[(px[i] * 77 + px[i + 1] * 150 + px[i + 2] * 29) >> 8]++
      const total = px.length / 4
      // The paper (most of a report photo) should become white and the print dark. Text can be a
      // tiny share of the pixels, so the dark end uses a very small share; if the page is almost
      // flat, keep a fixed span under the paper so faint print still darkens.
      let lo = 0, hi = 255, acc = 0
      while (lo < 255 && (acc += hist[lo]) < total * 0.002) lo++
      acc = 0
      while (hi > 0 && (acc += hist[hi]) < total * 0.01) hi--
      if (hi - lo < 80) lo = Math.max(0, hi - 80)
      if (lo > 8 || hi < 247) {
        const lut = new Uint8ClampedArray(256)
        for (let v = 0; v < 256; v++) lut[v] = ((v - lo) * 255) / (hi - lo)
        for (let i = 0; i < px.length; i += 4) { px[i] = lut[px[i]]; px[i + 1] = lut[px[i + 1]]; px[i + 2] = lut[px[i + 2]] }
        ctx.putImageData(data, 0, 0)
      }
    } catch { /* keep the plain copy */ }
    return await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.88))
  } finally { URL.revokeObjectURL(url) }
}
