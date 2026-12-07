import { dmy, inr, inWords, num } from '../lib/format'
import { QR } from './Letterhead'

const L = {
  en: { tax: 'TAX INVOICE', bill: 'BILL', est: 'ESTIMATE / QUOTATION', to: 'Bill to', desc: 'Description', qty: 'Qty', rate: 'Rate', taxable: 'Taxable', amount: 'Amount', sub: 'Taxable value', total: 'Grand total', paid: 'Paid', bal: 'Balance', due: 'due', words: 'Amount in words', sign: 'For', pos: 'Place of supply', scan: 'Scan to pay balance' },
  hi: { tax: 'टैक्स इनवॉइस', bill: 'बिल', est: 'एस्टीमेट / कोटेशन', to: 'ग्राहक', desc: 'विवरण', qty: 'मात्रा', rate: 'दर', taxable: 'राशि', amount: 'राशि', sub: 'कुल राशि', total: 'कुल योग', paid: 'जमा', bal: 'बकाया', due: 'देय तिथि', words: 'शब्दों में', sign: 'वास्ते', pos: 'राज्य', scan: 'बकाया भुगतान हेतु स्कैन करें' },
}

export function upiLink(b, amount, note) {
  if (!b.upi_id) return ''
  return `upi://pay?pa=${encodeURIComponent(b.upi_id)}&pn=${encodeURIComponent(b.upi_name || b.business_name)}&am=${Number(amount).toFixed(2)}&cu=INR&tn=${encodeURIComponent(note || '')}`
}

/** Printable GST / non-GST invoice. paper: 'a4' | 'thermal'. */
export default function InvoiceDoc({ s, b, lang = 'en', paper = 'a4' }) {
  const t = L[lang]
  const gst = s.bill_type === 'GST'
  const est = s.doc_type === 'estimate'
  const bal = Number(s.total) - Number(s.paid)
  const cust = s.customer || {}
  const interstate = gst && cust.gstin && b.state_code && !String(cust.gstin).startsWith(b.state_code)
  const half = Number(s.gst_total) / 2
  const upi = !est && bal > 0.5 ? upiLink(b, bal, s.bill_no) : ''
  const payModes = (s.payments || []).reduce((a, p) => ({ ...a, [p.mode]: (a[p.mode] || 0) + Number(p.amount) }), {})

  if (paper === 'thermal') {
    return (
      <div className="doc-page thermal inv">
        <div style={{ textAlign: 'center' }}><b style={{ fontSize: 15 }}>{b.business_name_hi}</b><br />{b.address_hi}<br />📞 {b.mobiles}{gst && <><br />GSTIN {b.gstin}</>}</div>
        <hr /><div><b>{est ? t.est : gst ? t.tax : t.bill}</b> {s.bill_no}<br />{dmy(s.sale_date, 'long')}<br />{cust.name} {cust.mobile ? '· ' + cust.mobile : ''}</div><hr />
        {s.lines.map((l) => <div key={l.id || l.description}>{l.description}<div style={{ display: 'flex', justifyContent: 'space-between' }}><span>{num(l.qty)} {l.unit} × {num(l.rate)}</span><b>{num(l.amount)}</b></div></div>)}
        <hr />
        {gst && <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>GST</span><span>{num(s.gst_total)}</span></div>}
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14 }}><b>{t.total}</b><b>{inr(s.total)}</b></div>
        {!est && <><div style={{ display: 'flex', justifyContent: 'space-between' }}><span>{t.paid}</span><span>{inr(s.paid)}</span></div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}><b>{t.bal}</b><b>{inr(bal)}</b></div></>}
        {upi && <div style={{ textAlign: 'center', marginTop: 6 }}><QR text={upi} size={110} /><br />{t.scan}</div>}
        <div style={{ textAlign: 'center', marginTop: 6 }}>🙏 धन्यवाद</div>
      </div>
    )
  }

  return (
    <div className="doc-page inv" style={{ fontFamily: lang === 'hi' ? 'var(--hi)' : 'var(--font)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16 }}>
        <div>
          <div className="brand-logo" style={{ fontSize: 40 }}>जलधारा</div>
          <div className="brand-latin" style={{ color: '#0d47a1' }}>J A L D H A R A</div>
          <div style={{ fontWeight: 800, fontSize: 16, color: '#0d47a1', marginTop: 4 }} className="hi">बोरवेल्स & पम्प</div>
          <div style={{ fontSize: 11, marginTop: 4, maxWidth: 320 }}>{lang === 'hi' ? b.address_hi : b.address_en}<br />📞 {b.mobiles}</div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <h2 style={{ color: '#0d47a1' }}>{est ? t.est : gst ? t.tax : t.bill}</h2>
          <div className="bold">{s.bill_no} · {dmy(s.sale_date, 'long')}</div>
          {gst && <div className="small">GSTIN: {b.gstin}</div>}
          {b.msme && <div className="small">MSME: {b.msme}</div>}
        </div>
      </div>
      <hr style={{ border: 0, borderTop: '2px solid #0d47a1', margin: '12px 0' }} />
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, fontSize: 13 }}>
        <div><div className="muted small">{t.to}</div><b>{cust.name}</b>{cust.mobile ? ' · ' + cust.mobile : ''}<br />
          {[cust.village && (lang === 'hi' ? 'ग्राम ' : 'Village ') + cust.village, cust.block && (lang === 'hi' ? 'ब्लॉक ' : 'Block ') + cust.block, cust.district].filter(Boolean).join(', ')}
          {cust.gstin && <><br />GSTIN: {cust.gstin}</>}</div>
        <div style={{ textAlign: 'right' }}>
          {s.job_no && <div>Job {s.job_no}</div>}
          {s.certificate && <div>Certificate {s.certificate.cert_no}</div>}
          {gst && <div>{t.pos}: {b.state} ({b.state_code})</div>}
        </div>
      </div>
      <table className="tbl" style={{ marginTop: 12 }}>
        <thead><tr><th>#</th><th>{t.desc}</th>{gst && <th>HSN/SAC</th>}<th className="num">{t.qty}</th><th className="num">{t.rate}</th>{gst && <th className="num">GST</th>}<th className="num">{gst ? t.taxable : t.amount}</th></tr></thead>
        <tbody>{s.lines.map((l, i) => (
          <tr key={l.id || i}><td>{i + 1}</td><td>{l.description}</td>{gst && <td>{l.hsn}</td>}<td className="num">{num(l.qty)} {l.unit}</td><td className="num">{inr(l.rate, { dec: Number(l.rate) % 1 !== 0 })}</td>{gst && <td className="num">{Number(l.gst_rate)}%</td>}<td className="num">{inr(l.amount)}</td></tr>
        ))}</tbody>
      </table>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 20, marginTop: 12, fontSize: 13 }}>
        <div style={{ flex: 1 }}>
          {!est && Number(s.paid) > 0 && <div><b>{t.paid}: {inr(s.paid)}</b> ({Object.entries(payModes).map(([m, a]) => `${m} ${inr(a)}`).join(' + ')})</div>}
          {!est && bal > 0.5 && <div className="red bold">{t.bal} {inr(bal)}{s.due_date ? ` · ${t.due} ${dmy(s.due_date, 'long')}` : ''}</div>}
          <div className="small" style={{ marginTop: 6 }}>{t.words}: {inWords(s.total)}</div>
          <div className="small muted" style={{ marginTop: 6, whiteSpace: 'pre-wrap' }}>{s.notes || b.bill_terms}</div>
          {b.bank_details && <div className="small" style={{ marginTop: 6, whiteSpace: 'pre-wrap' }}>{b.bank_details}</div>}
          {upi && <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginTop: 10 }}><QR text={upi} size={90} /><div className="small">{t.scan}<br /><b>{b.upi_id}</b></div></div>}
        </div>
        <div className="totals" style={{ width: 280 }}>
          <span>{t.sub}</span><span className="right">{inr(s.subtotal, { dec: true })}</span>
          {gst && (interstate ? <><span>IGST</span><span className="right">{inr(s.gst_total, { dec: true })}</span></> :
            <><span>CGST</span><span className="right">{inr(half, { dec: true })}</span><span>SGST</span><span className="right">{inr(half, { dec: true })}</span></>)}
          <span>Round off</span><span className="right">{inr(s.round_off, { dec: true })}</span>
          <span className="big">{t.total}</span><span className="big right">{inr(s.total)}</span>
        </div>
      </div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 40, fontWeight: 700, textAlign: 'center' }}>
        <div>{t.sign}<br /><span className="hi">{b.business_name_hi}</span><br /><br /><span className="small muted">Authorised signatory</span></div>
      </div>
    </div>
  )
}
