// Real PDF files made in the browser (the phone app has no working print window).
// The page is drawn exactly as on screen, so Hindi text and pictures stay correct.

const wait = (ms) => new Promise((r) => setTimeout(r, ms))

/** Wait until every <img> inside node has loaded (QR codes are generated a moment after render). */
async function imagesReady(node) {
  for (let i = 0; i < 40; i++) {
    const imgs = [...node.querySelectorAll('img')]
    if (imgs.every((im) => im.complete && im.naturalWidth > 0)) return
    await wait(100)
  }
}

/** Turn a .doc-page element into a PDF Blob. Page size in mm; long pages are split. */
export async function nodeToPdf(node, { width = 210, height = 297 } = {}) {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import('html2canvas'), import('jspdf')])
  if (document.fonts?.ready) await document.fonts.ready
  await imagesReady(node)
  const canvas = await html2canvas(node, {
    scale: 2, backgroundColor: '#ffffff', useCORS: true, logging: false,
    ignoreElements: (el) => el.classList?.contains('no-print'),
  })
  if (height === 'auto') height = Math.ceil((canvas.height * width) / canvas.width) + 1
  const pdf = new jsPDF({ unit: 'mm', format: [width, height], orientation: width > height ? 'l' : 'p' })
  const pageH = Math.round((canvas.width * height) / width) // canvas px per PDF page
  for (let y = 0, first = true; y < canvas.height - 4; y += pageH, first = false) {
    const part = document.createElement('canvas')
    part.width = canvas.width
    part.height = Math.min(pageH, canvas.height - y)
    part.getContext('2d').drawImage(canvas, 0, -y)
    if (!first) pdf.addPage([width, height])
    pdf.addImage(part.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, width, (part.height * width) / canvas.width)
  }
  return pdf.output('blob')
}

/** The Android app (android/ folder) exposes window.JaldharaApp for saving, sharing and printing. */
export const inApp = () => typeof window !== 'undefined' && !!window.JaldharaApp

const toBase64 = (blob) => new Promise((ok, bad) => {
  const r = new FileReader()
  r.onload = () => ok(String(r.result).split(',')[1])
  r.onerror = bad
  r.readAsDataURL(blob)
})

export function downloadBlob(blob, name) {
  if (inApp()) { toBase64(blob).then((b) => window.JaldharaApp.saveFile(name, blob.type || 'application/pdf', b)); return }
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60000)
}

/** Share the PDF file (WhatsApp etc.) where the phone supports it. Returns false if not supported. */
export async function shareBlob(blob, name, title) {
  if (inApp()) { window.JaldharaApp.shareFile(name, blob.type || 'application/pdf', await toBase64(blob), title || ''); return true }
  const file = new File([blob], name, { type: 'application/pdf' })
  if (!navigator.canShare?.({ files: [file] })) return false
  try { await navigator.share({ files: [file], title }) } catch (e) { if (e?.name !== 'AbortError') throw e }
  return true
}

/** Installed phone app (home-screen) — window.print() does nothing there. */
export const appPrint = (name) => { if (inApp()) { window.JaldharaApp.print(name || 'Jaldhara'); return true } return false }
export const isStandalone = () => window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true
