import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { get, post, put } from '../lib/api'
import { addDays, inr, num, today } from '../lib/format'
import { ErrorBox, Input, Loading, Select, Text, useToast } from '../components/ui'
import { TopBar } from '../components/Layout'
import LinesEditor, { blankLine, computeTotals, loadItems, TotalsBox } from '../components/LinesEditor'
import VideoUpload from '../components/VideoUpload'
import ScanBill, { scanLines } from '../components/ScanBill'

export default function PurchaseEntry() {
  const { id } = useParams()
  const nav = useNavigate()
  const toast = useToast()
  const [p, setP] = useState(null)
  const [lines, setLines] = useState([blankLine()])
  const [suppliers, setSuppliers] = useState([])
  const [paid, setPaid] = useState({ amount: '', mode: 'Cash' })
  const [low, setLow] = useState([])
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (v) => setP((x) => ({ ...x, [k]: v }))

  useEffect(() => {
    loadItems(true).catch(() => {})
    get('/suppliers').then(setSuppliers).catch(() => {})
    get('/items?low=1').then((r) => setLow(r.rows)).catch(() => {})
    if (id) get('/purchases/' + id).then((d) => { setP(d); setLines(d.lines.map((l) => ({ ...l, qty: Number(l.qty), rate: Number(l.rate), gst_rate: Number(l.gst_rate) }))) }).catch((e) => setErr(e.message))
    else setP({ purchase_date: today(), bill_type: 'GST', credit_days: 30 })
  }, [id])
  const t = useMemo(() => computeTotals(lines, p?.bill_type), [lines, p?.bill_type])

  const onScan = (r) => {
    const ls = scanLines(r)
    setP((x) => ({
      ...x, supplier_name: r.match?.name || r.party_name || x.supplier_name, supplier_id: r.match?.id || null,
      supplier_bill_no: r.bill_no || x.supplier_bill_no, purchase_date: r.bill_date || x.purchase_date,
      bill_type: r.bill_type || x.bill_type, photo: r.file, notes: [x.notes, r.notes].filter(Boolean).join('\n'),
    }))
    setLines(ls)
    if (Number(r.paid_amount) > 0) setPaid((x) => ({ ...x, amount: String(r.paid_amount) }))
    const calc = computeTotals(ls, r.bill_type).total
    toast(Number(r.total) > 0 && Math.abs(calc - Number(r.total)) > 1
      ? `${ls.length} item bhar gaye — bill total ${inr(r.total)} hai, hisab ${inr(calc)} aa raha, ek baar check karein` : `${ls.length} item bhar gaye ✓ check karke save karein`,
      Number(r.total) > 0 && Math.abs(calc - Number(r.total)) > 1 ? 'err' : undefined)
  }

  const save = async () => {
    setBusy(true); setErr('')
    try {
      const body = { ...p, lines, payments: Number(paid.amount) > 0 ? [paid] : [] }
      const r = id ? await put('/purchases/' + id, body) : await post('/purchases', body)
      toast('Purchase save ho gaya — stock update ho gaya')
      nav('/bills/purchase/' + r.id, { replace: true })
    } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }

  if (!p) return <><TopBar title="Purchase entry" /><div className="content"><ErrorBox error={err} /><Loading /></div></>
  return (
    <>
      <TopBar title={id ? 'Edit purchase' : 'Purchase entry'} sub="Supplier bill — stock goes up automatically" />
      <div className="content">
        <div className="split">
          <div className="card">
            {!id && <ScanBill kind="purchase" onResult={onScan} />}
            <div className="grid g3">
              <div className="field"><span>Supplier</span>
                <input className="input" list="suppliers" value={p.supplier_name ?? ''} placeholder="Supplier ka naam"
                  onChange={(e) => { const s = suppliers.find((x) => x.name === e.target.value); setP({ ...p, supplier_name: e.target.value, supplier_id: s?.id || null }) }} />
                <datalist id="suppliers">{suppliers.map((s) => <option key={s.id} value={s.name} />)}</datalist>
              </div>
              <Input label="Supplier bill no." value={p.supplier_bill_no} onChange={set('supplier_bill_no')} />
              <Input label="Date" type="date" value={p.purchase_date} onChange={set('purchase_date')} />
              <Select label="Bill type" value={p.bill_type} onChange={set('bill_type')} options={[{ value: 'GST', label: 'GST' }, { value: 'NONGST', label: 'Non-GST' }]} placeholder="" />
              <Select label="Payment" value={String(p.credit_days ?? 0)} onChange={(v) => setP({ ...p, credit_days: Number(v), due_date: addDays(p.purchase_date, Number(v)) })} placeholder=""
                options={[{ value: '0', label: 'Cash / turant' }, { value: '15', label: 'Credit — 15 days' }, { value: '30', label: 'Credit — 30 days' }, { value: '45', label: 'Credit — 45 days' }, { value: '60', label: 'Credit — 60 days' }]} />
              <Input label="Pay by" type="date" value={p.due_date || addDays(p.purchase_date, Number(p.credit_days || 0))} onChange={set('due_date')} />
            </div>
            <div className="form-sec">Items</div>
            <LinesEditor lines={lines} setLines={setLines} billType={p.bill_type} purchase />
            <div className="grid g2 mt" style={{ alignItems: 'start' }}>
              <div className="grid">
                <div className="grid g2 keep2">
                  <Input label="Paid now" type="number" value={paid.amount} onChange={(v) => setPaid({ ...paid, amount: v })} />
                  <Select label="Mode" value={paid.mode} onChange={(v) => setPaid({ ...paid, mode: v })} options={['Cash', 'UPI', 'Bank', 'Cheque']} placeholder="" />
                </div>
                <Text label="Notes" value={p.notes} onChange={set('notes')} />
                <VideoUpload label="Supplier bill photo copy" accept="image/*,application/pdf" capture="environment" value={p.photo} onChange={set('photo')} />
              </div>
              <TotalsBox t={t} billType={p.bill_type}>
                {Number(p.paid) > 0 && <><span>Pehle diya</span><span className="right">{inr(p.paid)}</span></>}
              </TotalsBox>
            </div>
            <div className="small muted mt">Stock goes up automatically. Supplier payment due shows in reminders.</div>
            <div className="mt"><ErrorBox error={err} /></div>
            <div className="row mt" style={{ justifyContent: 'flex-end' }}>
              <button className="btn" onClick={() => nav(-1)}>Cancel</button>
              <button className="btn primary" disabled={busy} onClick={save}>{busy ? 'Save…' : 'Save purchase'}</button>
            </div>
          </div>
          <div className="card">
            <div className="card-h"><h3>Stock</h3><div className="spacer" />{low.length > 0 && <span className="badge b-amber">⚠ {low.length} low</span>}</div>
            {low.length === 0 ? <div className="empty">Sab item stock me hain ✓</div> : (
              <div className="tbl-wrap"><table className="tbl">
                <thead><tr><th>Item</th><th className="num">Stock</th><th className="num">Min</th><th className="num">Buy rate</th></tr></thead>
                <tbody>{low.map((i) => <tr key={i.id}><td>{i.name}</td><td className="num red bold">{num(i.stock)} {i.unit}</td><td className="num">{num(i.min_stock)}</td><td className="num">{inr(i.buy_rate)}</td></tr>)}</tbody>
              </table></div>
            )}
            <Link to="/stock" className="btn sm mt">Poora stock dekhein →</Link>
          </div>
        </div>
      </div>
    </>
  )
}
