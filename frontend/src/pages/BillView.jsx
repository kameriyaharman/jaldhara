import { useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { del, fileUrl, get, post } from '../lib/api'
import { dmy, inr, num, today } from '../lib/format'
import { Badge, ErrorBox, Input, Loading, Modal, Select, openLink, useLoad, useSettings, useToast } from '../components/ui'
import { TopBar, useUser } from '../components/Layout'
import InvoiceDoc from '../components/InvoiceDoc'
import { appPrint, downloadBlob, isStandalone, nodeToPdf, shareBlob } from '../lib/pdf'

function PaymentModal({ path, balance, onClose, onSaved }) {
  const [f, setF] = useState({ amount: balance > 0 ? Math.round(balance) : '', mode: 'Cash', pay_date: today(), note: '' })
  const [err, setErr] = useState('')
  const save = async () => { try { await post(path, f); onSaved() } catch (e) { setErr(e.message) } }
  return (
    <Modal title="Payment jodein" onClose={onClose} footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" onClick={save}>Save payment</button></>}>
      <div className="grid g2">
        <Input label="Amount" type="number" value={f.amount} onChange={(v) => setF({ ...f, amount: v })} autoFocus />
        <Select label="Mode" value={f.mode} onChange={(v) => setF({ ...f, mode: v })} options={['Cash', 'UPI', 'Bank', 'Cheque']} placeholder="" />
        <Input label="Date" type="date" value={f.pay_date} onChange={(v) => setF({ ...f, pay_date: v })} />
        <Input label="Note" value={f.note} onChange={(v) => setF({ ...f, note: v })} />
      </div>
      <div className="mt"><ErrorBox error={err} /></div>
    </Modal>
  )
}

function Payments({ list, onDelete, admin }) {
  if (!list?.length) return <div className="small muted">Abhi koi payment nahi</div>
  return (
    <div className="tbl-wrap"><table className="tbl">
      <thead><tr><th>Date</th><th>Mode</th><th className="num">Amount</th>{admin && <th></th>}</tr></thead>
      <tbody>{list.map((p) => <tr key={p.id}><td>{dmy(p.pay_date)}</td><td>{p.mode}{p.note ? ' · ' + p.note : ''}</td><td className="num">{inr(p.amount)}</td>
        {admin && <td><button className="btn sm danger" onClick={() => onDelete(p)}>✕</button></td>}</tr>)}</tbody>
    </table></div>
  )
}

export default function BillView({ kind }) {
  const { id } = useParams()
  const nav = useNavigate()
  const toast = useToast()
  const { user } = useUser()
  const admin = user?.role === 'admin'
  const { settings } = useSettings()
  const [lang, setLang] = useState('en')
  const [paper, setPaper] = useState('a4')
  const [payOpen, setPayOpen] = useState(false)
  const { data: s, error, reload } = useLoad(() => get(`/${kind === 'sale' ? 'sales' : 'purchases'}/${id}`), [kind, id])
  const bal = s ? Number(s.total) - Number(s.paid) : 0

  const share = async (via) => { try { const r = await get(`/sales/${id}/share`); openLink(via === 'sms' ? r.sms : r.whatsapp) } catch (e) { toast(e.message, 'err') } }
  const act = async (fn, msg) => { try { await fn(); toast(msg); reload() } catch (e) { toast(e.message, 'err') } }
  const delPayment = (p) => window.confirm('Payment hatayein?') && act(() => del('/payments/' + p.id), 'Payment hata diya')
  const pdfRef = useRef()
  const [pdfBusy, setPdfBusy] = useState(false)
  const savePdf = async (shareIt) => {
    setPdfBusy(true)
    try {
      const blob = await nodeToPdf(pdfRef.current.querySelector('.doc-page'), paper === 'thermal' ? { width: 80, height: 'auto' } : { width: 210, height: 297 })
      const name = `${(s.bill_no || 'bill').replace(/[\\/]+/g, '-')}.pdf`
      if (shareIt && await shareBlob(blob, name, s.bill_no)) return
      downloadBlob(blob, name)
      toast(shareIt ? 'Is phone me share nahi hota — PDF download ho gaya' : 'PDF download ho gaya — Downloads me dekhein')
    } catch (e) { toast('PDF nahi bana: ' + e.message, 'err') } finally { setPdfBusy(false) }
  }
  const print = () => {
    document.body.classList.toggle('thermal-print', paper === 'thermal')
    if (appPrint(s.bill_no)) return // Android app: phone's own print screen
    if (isStandalone()) return savePdf(false) // home-screen web app has no print window
    window.print()
  }

  if (error) return <><TopBar title="Bill" /><div className="content"><ErrorBox error={error} /></div></>
  if (!s || !settings) return <><TopBar title="Bill" /><div className="content"><Loading /></div></>

  if (kind === 'purchase') {
    return (
      <>
        <TopBar title={`Purchase · ${s.supplier_bill_no || '#' + s.id}`} sub={`${s.supplier_name} · ${dmy(s.purchase_date, 'long')}`}>
          <Link className="btn" to={`/purchases/${id}/edit`}>✎ Edit</Link>
          {bal > 0.5 && <button className="btn primary" onClick={() => setPayOpen(true)}>₹ Payment diya</button>}
        </TopBar>
        <div className="content">
          <div className="split">
            <div className="card">
              <div className="tbl-wrap"><table className="tbl">
                <thead><tr><th>Item</th><th className="num">Qty</th><th className="num">Rate</th><th className="num">GST</th><th className="num">Amount</th></tr></thead>
                <tbody>{s.lines.map((l) => <tr key={l.id}><td>{l.description}</td><td className="num">{num(l.qty)} {l.unit}</td><td className="num">{inr(l.rate)}</td><td className="num">{Number(l.gst_rate)}%</td><td className="num">{inr(l.amount)}</td></tr>)}</tbody>
              </table></div>
              <div className="totals mt">
                <span>Taxable</span><span className="right">{inr(s.subtotal, { dec: true })}</span>
                <span>GST</span><span className="right">{inr(s.gst_total, { dec: true })}</span>
                <span className="big">Total</span><span className="big right">{inr(s.total)}</span>
                <span>Paid</span><span className="right">{inr(s.paid)}</span>
                <span className="bold">Balance</span><span className={'right bold ' + (bal > 0.5 ? 'red' : 'green')}>{inr(bal)}</span>
              </div>
              {s.notes && <div className="mt small">{s.notes}</div>}
            </div>
            <div className="grid">
              <div className="card"><div className="card-h"><h3>Payments</h3><div className="spacer" />{bal > 0.5 ? <Badge tone="amber">Pay by {dmy(s.due_date)}</Badge> : <Badge tone="green">Paid</Badge>}</div>
                <Payments list={s.payments} admin={admin} onDelete={delPayment} /></div>
              {s.photo && <div className="card"><h3 style={{ fontSize: 15, marginBottom: 8 }}>Supplier bill copy</h3>
                {/\.pdf$/i.test(s.photo) ? <a className="btn" href={fileUrl(s.photo)} target="_blank" rel="noreferrer">PDF kholein</a> : <a href={fileUrl(s.photo)} target="_blank" rel="noreferrer"><img src={fileUrl(s.photo)} alt="" style={{ width: '100%', borderRadius: 8 }} /></a>}</div>}
              {admin && <button className="btn danger" onClick={() => window.confirm('Purchase delete karein? Stock wapas kam ho jayega.') && del('/purchases/' + id).then(() => nav('/bills'))}>Delete purchase</button>}
            </div>
          </div>
        </div>
        {payOpen && <PaymentModal path={`/purchases/${id}/payments`} balance={bal} onClose={() => setPayOpen(false)} onSaved={() => { setPayOpen(false); reload() }} />}
      </>
    )
  }

  const est = s.doc_type === 'estimate'
  return (
    <>
      <TopBar title={`${est ? 'Estimate' : 'Bill'} ${s.bill_no}`} sub={`${s.customer_name} · ${dmy(s.sale_date, 'long')}`} />
      <div className="content">
        <div className="split side">
          <div style={{ overflowX: 'auto' }}><InvoiceDoc s={s} b={settings} lang={lang} paper={paper} /></div>
          <div className="pdf-render" ref={pdfRef} aria-hidden="true"><InvoiceDoc s={s} b={settings} lang={lang} paper={paper} /></div>
          <div className="grid no-print" style={{ alignContent: 'start' }}>
            <div className="card grid" style={{ gap: 8 }}>
              <div className="row">{s.status === 'cancelled' ? <Badge tone="red">Cancelled</Badge> : s.status === 'draft' ? <Badge>Draft</Badge> : est ? <Badge tone="blue">Estimate</Badge> : bal > 0.5 ? <Badge tone="red">Due {inr(bal)}</Badge> : <Badge tone="green">Paid</Badge>}
                <div className="spacer" /><span className="small muted">{s.job_no}</span></div>
              <div className="chips"><button className={'chip' + (lang === 'en' ? ' on' : '')} onClick={() => setLang('en')}>English</button><button className={'chip' + (lang === 'hi' ? ' on' : '')} onClick={() => setLang('hi')}>हिंदी</button></div>
              <div className="chips"><button className={'chip' + (paper === 'a4' ? ' on' : '')} onClick={() => setPaper('a4')}>A4</button><button className={'chip' + (paper === 'thermal' ? ' on' : '')} onClick={() => setPaper('thermal')}>Thermal 80mm</button></div>
              <button className="btn" disabled={pdfBusy} onClick={print}>🖨 Print</button>
              <button className="btn" disabled={pdfBusy} onClick={() => savePdf(false)}>{pdfBusy ? 'PDF ban raha hai…' : '⬇ PDF download'}</button>
              <button className="btn" disabled={pdfBusy} onClick={() => savePdf(true)}>📤 PDF share</button>
              <button className="btn green" onClick={() => share('wa')}>💬 WhatsApp (bill + UPI link)</button>
              <button className="btn" onClick={() => share('sms')}>✉ SMS</button>
              {s.status !== 'cancelled' && <Link className="btn" to={`/sales/${id}/edit`}>✎ Edit</Link>}
              {est && <button className="btn primary" onClick={() => act(() => post(`/sales/${id}/convert`), 'Bill ban gaya')}>➜ Convert to bill</button>}
              {!est && s.status === 'final' && bal > 0.5 && <button className="btn primary" onClick={() => setPayOpen(true)}>₹ Payment mila</button>}
              {!est && s.status === 'draft' && <Link className="btn primary" to={`/sales/${id}/edit`}>Final bill banayein</Link>}
              {!est && s.borewell?.depth_ft && !s.certificate && <Link className="btn" to={`/certificates/new?sale_id=${id}`}>📜 Make certificate</Link>}
              {s.certificate && <Link className="btn" to={`/certificates/${s.certificate.id}`}>📜 {s.certificate.cert_no}</Link>}
              <Link className="btn" to={`/customers/${s.customer_id}`}>👤 Customer profile</Link>
              {admin && s.status !== 'cancelled' && <button className="btn danger" onClick={() => window.confirm('Bill cancel karein? Stock wapas aa jayega aur payments hat jayenge.') && act(() => post(`/sales/${id}/cancel`), 'Bill cancel ho gaya')}>Cancel bill</button>}
            </div>
            {!est && <div className="card"><div className="card-h"><h3>Payments</h3></div><Payments list={s.payments} admin={admin} onDelete={delPayment} />
              {s.reminders?.length > 0 && <div className="small muted mt">{s.reminders.length} reminder bheje · last {dmy(s.reminders[0].sent_at)}</div>}</div>}
          </div>
        </div>
      </div>
      {payOpen && <PaymentModal path={`/sales/${id}/payments`} balance={bal} onClose={() => setPayOpen(false)} onSaved={() => { setPayOpen(false); reload(); toast('Payment save ho gaya') }} />}
    </>
  )
}
