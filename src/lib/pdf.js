
// Renders the on-screen A4 prescription sheet into a one-page A4 PDF.
// The on-screen sheet is scaled to fit; we capture an unscaled off-screen copy.
export async function sheetToPdf(el) {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import('html2canvas'), import('jspdf')])
  await document.fonts?.ready
  const holder = document.createElement('div')
  holder.style.cssText = 'position:fixed;left:-10000px;top:0;width:794px;z-index:-1'
  const copy = el.cloneNode(true)
  holder.appendChild(copy)
  document.body.appendChild(holder)
  let canvas
  try {
    await Promise.all([...copy.querySelectorAll('img')].map((i) => (i.decode ? i.decode().catch(() => {}) : null)))
    canvas = await html2canvas(copy, { scale: 2.2, useCORS: true, backgroundColor: '#ffffff', width: 794, height: 1123, windowWidth: 1200 })
  } finally {
    holder.remove()
  }
  const pdf = new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4', compress: true })
  pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 210, 297)
  return pdf.output('blob')
}

export function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url; a.download = name
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 4000)
}

// Mobile: opens the share sheet with the PDF attached (WhatsApp, Messenger, Gmail …).
export async function sharePdf(blob, name, text) {
  const file = new File([blob], name, { type: 'application/pdf' })
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    await navigator.share({ files: [file], title: name, text })
    return true
  }
  return false
}
