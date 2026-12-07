import { useParams } from 'react-router-dom'
import { fileUrl, get } from '../lib/api'
import { dmy, inr, num } from '../lib/format'
import { ErrorBox, Loading, useLoad } from '../components/ui'
import { CertificateDoc, QR } from '../components/Letterhead'
import { upiLink } from '../components/InvoiceDoc'

function Shell({ children }) {
  return <div style={{ background: 'var(--bg)', minHeight: '100%', padding: '14px 10px 40px' }}>{children}</div>
}

/** Opened from the QR on a certificate: shows the certificate + drilling / pump videos. */
export function PublicCert() {
  const { token } = useParams()
  const { data, error } = useLoad(() => get('/public/cert/' + token), [token])
  if (error) return <Shell><ErrorBox error={error} /></Shell>
  if (!data) return <Shell><Loading /></Shell>
  const c = data.certificate
  return (
    <Shell>
      <div style={{ maxWidth: 820, margin: '0 auto' }}>
        <div className="ok-msg mb no-print">✓ Ye certificate {data.business.business_name} ke record se verify hai — {c.cert_no}, {dmy(c.cert_date, 'long')}</div>
        {(c.drilling_video || c.pump_video) && (
          <div className="card mb no-print">
            <div className="vids">
              {c.drilling_video && <div><div className="bold mb hi">बोरवेल ड्रिलिंग वीडियो</div><video src={fileUrl(c.drilling_video)} controls preload="metadata" style={{ width: '100%', borderRadius: 8 }} /></div>}
              {c.pump_video && <div><div className="bold mb hi">पम्प इंस्टॉलेशन + पानी टेस्ट</div><video src={fileUrl(c.pump_video)} controls preload="metadata" style={{ width: '100%', borderRadius: 8 }} /></div>}
            </div>
          </div>
        )}
        <div style={{ overflowX: 'auto' }}><CertificateDoc c={c} b={data.business} verifyUrl={window.location.href} /></div>
        <div className="doc-actions"><button className="btn" onClick={() => window.print()}>🖨 Print / PDF</button></div>
      </div>
    </Shell>
  )
}

/** Payment page linked from reminders / bills: bill summary + UPI. */
export function PublicPay() {
  const { token } = useParams()
  const { data, error } = useLoad(() => get('/public/pay/' + token), [token])
  if (error) return <Shell><ErrorBox error={error} /></Shell>
  if (!data) return <Shell><Loading /></Shell>
  const { bill: s, business: b } = data
  const bal = Number(s.balance)
  const upi = bal > 0.5 ? upiLink(b, bal, s.bill_no) : ''
  return (
    <Shell>
      <div className="card" style={{ maxWidth: 460, margin: '0 auto' }}>
        <div style={{ textAlign: 'center' }}>
          <div className="brand-logo" style={{ fontSize: 34 }}>जलधारा</div>
          <div className="hi bold" style={{ color: '#0d47a1' }}>बोरवेल्स & पम्प</div>
          <div className="small muted">{b.address_hi}<br />📞 {b.mobiles}</div>
        </div>
        <hr />
        <div className="kv">
          <span>Bill</span><span className="bold">{s.bill_no} · {dmy(s.sale_date, 'long')}</span>
          <span>Customer</span><span>{s.customer_name}{s.village ? ', ' + s.village : ''}</span>
          <span>Work</span><span>{s.work}</span>
          <span>Total</span><span>{inr(s.total)}</span>
          <span>Paid</span><span>{inr(s.paid)}</span>
          <span className="bold">Balance</span><span className={'bold ' + (bal > 0.5 ? 'red' : 'green')}>{inr(bal)}</span>
        </div>
        <details className="mt"><summary className="small">Items</summary>
          {s.lines.map((l, i) => <div key={i} className="small" style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0' }}><span>{l.description} · {num(l.qty)} {l.unit}</span><span>{inr(l.amount)}</span></div>)}
        </details>
        {bal <= 0.5 ? <div className="ok-msg mt">✓ Poora bhugtan ho gaya. Dhanyavaad 🙏</div> : upi ? (
          <div style={{ textAlign: 'center', marginTop: 16 }}>
            <QR text={upi} size={190} />
            <div className="small muted">Kisi bhi UPI app se scan karein · {b.upi_id}</div>
            <a className="btn primary block mt" href={upi}>📱 UPI app se {inr(bal)} bhejein</a>
          </div>
        ) : <div className="small muted mt">Bhugtan ke liye call karein: {b.mobiles}</div>}
      </div>
    </Shell>
  )
}
