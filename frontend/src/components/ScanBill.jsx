import { useEffect, useRef, useState } from 'react'
import { get, post, uploadFile } from '../lib/api'
import { parseBill } from '../lib/billParse'
import { blankLine, loadItems } from './LinesEditor'

/** Free scan: Tesseract OCR runs on the phone itself (Hindi + English), no API key needed. */
async function ocrBill(file, kind, onStep) {
  const { createWorker } = await import('tesseract.js')
  onStep('OCR load ho raha hai… (pehli baar 1 minute)')
  const base = import.meta.env.BASE_URL + 'ocr/'
  const worker = await createWorker(['eng', 'hin'], 1, {
    workerPath: base + 'worker.min.js', corePath: base, langPath: base.replace(/\/$/, ''), gzip: true,
    errorHandler: (e) => console.error('OCR', e),
    logger: (m) => { if (m.status === 'recognizing text') onStep(`Bill padh rahe hain… ${Math.round(m.progress * 100)}%`) },
  })
  try {
    const { data } = await worker.recognize(file)
    const items = await loadItems().catch(() => [])
    const r = parseBill(data.text || '', kind, items)
    r.raw_text = data.text || ''
    r.match = (await post('/scan/match', { kind, name: r.party_name, mobile: r.party_mobile }).catch(() => ({}))).match || null
    return r
  } finally { await worker.terminate() }
}

/** Shrink a phone photo to ≤2000px JPEG so it uploads fast and stays under the API image limit. */
async function shrink(file) {
  if (!file.type.startsWith('image/')) return file
  try {
    const bmp = await createImageBitmap(file)
    const k = Math.min(1, 2000 / Math.max(bmp.width, bmp.height))
    const c = document.createElement('canvas')
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k)
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height)
    const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.85))
    return blob ? new File([blob], 'bill.jpg', { type: 'image/jpeg' }) : file
  } catch { return file }
}

/** Scanned lines → editor lines. */
export function scanLines(r) {
  const out = (r.lines || []).filter((l) => l.description).map((l) => ({
    ...blankLine(), description: l.description, qty: Number(l.qty) || 1, unit: l.unit || 'pc',
    rate: Number(l.rate) || '', gst_rate: Number(l.gst_rate) || 0, hsn: l.hsn || '', item_id: l.item_id || null,
  }))
  return out.length ? out : [blankLine()]
}

/** "📷 Bill scan" button: photo → Claude reads it → onResult(data). */
export default function ScanBill({ kind, onResult }) {
  const ref = useRef()
  const [busy, setBusy] = useState('')
  const [err, setErr] = useState('')
  const [raw, setRaw] = useState('')
  const [ai, setAi] = useState(false)
  useEffect(() => { get('/scan/status').then((r) => setAi(!!r.enabled)).catch(() => {}) }, [])
  const pick = async (e) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    setErr('')
    try {
      setBusy('Photo upload ho rahi hai…')
      const img = await shrink(f)
      const file = await uploadFile(img)
      let r
      if (ai) { setBusy('Bill padh rahe hain… (20–40 sec)'); r = await post('/scan/bill', { file, kind }) }
      else {
        if (!img.type.startsWith('image/')) throw new Error('Free scan me sirf photo chalti hai, PDF nahi')
        r = await ocrBill(img, kind, setBusy)
        r.file = file
        if (!r.lines.length) throw Object.assign(new Error('Bill ki line samajh nahi aayi — saaf, seedhi photo lein ya haath se bharein'), { raw: r.raw_text })
      }
      setRaw(r.raw_text || '')
      onResult(r)
    } catch (ex) { setErr(ex.message); setRaw(ex.raw || '') } finally { setBusy('') }
  }
  return (
    <div className="scan-box">
      <button type="button" className="btn primary" disabled={!!busy} onClick={() => ref.current.click()}>
        📷 {busy ? busy : 'Bill scan karein — photo se poori entry'}
      </button>
      <input ref={ref} type="file" accept="image/*,application/pdf" hidden onChange={pick} />
      <div className="small muted">Haath se likha ya chhapa bill — photo lein, sab kuch apne aap bhar jayega. Save se pehle ek baar check kar lein.</div>
      {!ai && <div className="small muted">Free scan: chhapa bill achha padhta hai, haath ka likha kabhi-kabhi galat padh sakta hai. Achhi roshni me, bill seedha rakh ke photo lein.</div>}
      {err && <div className="small red">{err}</div>}
      {raw && <details className="small"><summary>Photo se padha gaya text</summary><pre style={{ whiteSpace: 'pre-wrap', margin: 0 }}>{raw}</pre></details>}
    </div>
  )
}
