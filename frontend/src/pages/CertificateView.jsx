import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { get, post } from '../lib/api'
import { ErrorBox, Loading, openLink, useLoad, useSettings, useToast } from '../components/ui'
import { TopBar } from '../components/Layout'
import { CertificateDoc } from '../components/Letterhead'
import { fileUrl } from '../lib/api'
import { appPrint, downloadBlob, isStandalone, nodeToPdf, shareBlob } from '../lib/pdf'

export default function CertificateView() {
  const { id } = useParams()
  const toast = useToast()
  const { settings } = useSettings()
  const { data: c, error, reload } = useLoad(() => get('/certificates/' + id), [id])
  const [lh, setLh] = useState(true)
  useEffect(() => { if (settings) setLh(settings.cert_print_mode !== 'full') }, [settings])
  const send = async (kind) => {
    try {
      const r = await get(`/certificates/${id}/share`)
      openLink(kind === 'sms' ? r.sms : r.whatsapp)
      await post(`/certificates/${id}/sent`, { via: kind === 'sms' ? 'SMS' : 'WhatsApp' })
      reload()
    } catch (e) { toast(e.message, 'err') }
  }
  const pdfRef = useRef()
  const [pdfBusy, setPdfBusy] = useState(false)
  const makePdf = async () => nodeToPdf(pdfRef.current.querySelector('.doc-page'), { width: 215.9, height: 330.2 })
  const fileName = () => `${c.cert_no}-${(c.c_name || '').trim().replace(/\s+/g, '-')}.pdf`
  const savePdf = async (share) => {
    setPdfBusy(true)
    try {
      const blob = await makePdf()
      if (share && await shareBlob(blob, fileName(), 'जल क्षमता प्रमाण पत्र ' + c.cert_no)) return
      downloadBlob(blob, fileName())
      toast(share ? 'Is phone me share nahi hota — PDF download ho gaya' : 'PDF download ho gaya — Downloads me dekhein')
    } catch (e) { toast('PDF nahi bana: ' + e.message, 'err') } finally { setPdfBusy(false) }
  }
  // The installed phone app can't open a print window: give the PDF file to print from instead.
  const print = () => (appPrint(c.cert_no) || (isStandalone() ? savePdf(false) : window.print()))
  return (
    <>
      <TopBar title={'जल क्षमता प्रमाण पत्र' + (c ? ' — ' + c.cert_no : '')} sub="F4 page" />
      <div className="content">
        <ErrorBox error={error} />
        {!c || !settings ? <Loading /> : (
          <div className="split side">
            <div style={{ overflowX: 'auto' }}><CertificateDoc c={c} b={settings} verifyUrl={c.verify_url} onLetterhead={lh} /></div>
            <div className="pdf-render" ref={pdfRef} aria-hidden="true"><CertificateDoc c={c} b={settings} verifyUrl={c.verify_url} onLetterhead={lh} /></div>
            <div className="card no-print" style={{ position: 'sticky', top: 10 }}>
              <h3 style={{ fontSize: 15, marginBottom: 10 }}>Certificate ke saath</h3>
              <div className="grid" style={{ gap: 8 }}>
                <div className="seg">
                  <button className={'btn sm' + (lh ? ' primary' : '')} onClick={() => setLh(true)}>Chhape letterhead par</button>
                  <button className={'btn sm' + (!lh ? ' primary' : '')} onClick={() => setLh(false)}>Saada kagaz</button>
                </div>
                <div className="small muted">{lh ? 'Sirf beech ka likha chhapega — apna letterhead kagaz printer me lagayein.' : 'Poora design (letterhead ke saath) chhapega.'}</div>
                <button className="btn primary" disabled={pdfBusy} onClick={print}>🖨 Print (F4)</button>
                <button className="btn" disabled={pdfBusy} onClick={() => savePdf(false)}>{pdfBusy ? 'PDF ban raha hai…' : '⬇ PDF download'}</button>
                <button className="btn" disabled={pdfBusy} onClick={() => savePdf(true)}>📤 PDF share (WhatsApp)</button>
                <button className="btn green" onClick={() => send('wa')}>💬 Send on WhatsApp</button>
                <button className="btn" onClick={() => send('sms')}>✉ SMS</button>
                <Link className="btn" to={`/certificates/${id}/edit`}>✎ Edit</Link>
                <a className="btn" href={c.verify_url} target="_blank" rel="noreferrer">🔗 QR page dekhein</a>
                {c.sent_via && <div className="ok-msg small">{c.sent_via} par bheja gaya ✓</div>}
                {c.drilling_video && <video src={fileUrl(c.drilling_video)} controls preload="metadata" style={{ width: '100%', borderRadius: 8 }} />}
                {c.pump_video && <video src={fileUrl(c.pump_video)} controls preload="metadata" style={{ width: '100%', borderRadius: 8 }} />}
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  )
}
