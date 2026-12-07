import { useRef, useState } from 'react'
import { post, uploadFile } from '../lib/api'
import { blankLine } from './LinesEditor'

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
  const pick = async (e) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    setErr('')
    try {
      setBusy('Photo upload ho rahi hai…')
      const file = await uploadFile(await shrink(f))
      setBusy('Bill padh rahe hain… (20–40 sec)')
      onResult(await post('/scan/bill', { file, kind }))
    } catch (ex) { setErr(ex.message) } finally { setBusy('') }
  }
  return (
    <div className="scan-box">
      <button type="button" className="btn primary" disabled={!!busy} onClick={() => ref.current.click()}>
        📷 {busy ? busy : 'Bill scan karein — photo se poori entry'}
      </button>
      <input ref={ref} type="file" accept="image/*,application/pdf" hidden onChange={pick} />
      <div className="small muted">Haath se likha ya chhapa bill — photo lein, sab kuch apne aap bhar jayega. Save se pehle ek baar check kar lein.</div>
      {err && <div className="small red">{err}</div>}
    </div>
  )
}
