import { useRef, useState } from 'react'
import { fileUrl, uploadFile } from '../lib/api'

/** Upload a video (or photo) in chunks; value is 'files/<token>'. */
export default function VideoUpload({ label, value, onChange, accept = 'video/*', capture }) {
  const ref = useRef()
  const [prog, setProg] = useState(null)
  const [err, setErr] = useState('')
  const pick = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 200 * 1024 * 1024) { setErr('File 200 MB se badi hai'); return }
    setErr(''); setProg(0)
    try { onChange(await uploadFile(file, setProg)) } catch (ex) { setErr(ex.message) } finally { setProg(null); e.target.value = '' }
  }
  const isImg = accept.startsWith('image')
  return (
    <div className="vid">
      <div className="bold small" style={{ marginBottom: 8 }}>{label}</div>
      {value ? (isImg ? <img src={fileUrl(value)} alt="" style={{ maxWidth: '100%', maxHeight: 170, borderRadius: 8 }} /> : <video src={fileUrl(value)} controls preload="metadata" />)
        : <div style={{ fontSize: 34, padding: 14, opacity: .5 }}>{isImg ? '🖼' : '▶'}</div>}
      <div className="row" style={{ justifyContent: 'center', marginTop: 8 }}>
        <button type="button" className="btn sm" disabled={prog !== null} onClick={() => ref.current.click()}>⬆ {value ? 'Badlein' : 'Upload'}</button>
        {value && <button type="button" className="btn sm danger" onClick={() => onChange('')}>Hatayein</button>}
      </div>
      <input ref={ref} type="file" accept={accept} capture={capture} hidden onChange={pick} />
      {prog !== null && <div className="progress"><div style={{ width: Math.round(prog * 100) + '%' }} /></div>}
      {prog !== null && <div className="small muted">{Math.round(prog * 100)}%</div>}
      <div className="small muted" style={{ marginTop: 4 }}>{isImg ? 'Photo' : 'mobile se seedha · max 200 MB'}</div>
      {err && <div className="small red">{err}</div>}
    </div>
  )
}
