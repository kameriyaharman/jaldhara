import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { get, post, put } from '../lib/api'
import { addDays, inr, today } from '../lib/format'
import { Chips, ErrorBox, Input, Loading, Select, Text, useMasters, useSettings, useToast } from '../components/ui'
import { TopBar } from '../components/Layout'
import { CustomerPicker } from '../components/CustomerForm'
import LinesEditor, { blankLine, computeTotals, loadItems, TotalsBox } from '../components/LinesEditor'
import ScanBill, { scanLines } from '../components/ScanBill'

/** Split a depth into slab lines, e.g. 280 ft of 6.5" → 0–200 @95, 200–280 @110. */
function drillingLines(size, depth, slabs, hsn, gst) {
  const out = []
  for (const [a, b, rate] of slabs[size] || []) {
    if (depth <= a) break
    const ft = Math.min(depth, b) - a
    out.push({ description: `Borewell drilling ${size} (${a}–${Math.min(depth, b)} ft)`, qty: ft, unit: 'ft', rate, gst_rate: Number(gst), hsn, item_id: null, drill: true })
  }
  return out
}

export default function SaleEntry() {
  const { id } = useParams()
  const [sp] = useSearchParams()
  const nav = useNavigate()
  const toast = useToast()
  const m = useMasters()
  const { settings } = useSettings()
  const [s, setS] = useState(null)
  const [cust, setCust] = useState(null)
  const [lines, setLines] = useState([blankLine()])
  const [bore, setBore] = useState({})
  const [withBore, setWithBore] = useState(false)
  const [pay, setPay] = useState({ Cash: '', UPI: '' })
  const [offers, setOffers] = useState([])
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (v) => setS((x) => ({ ...x, [k]: v }))

  useEffect(() => {
    loadItems(true).catch(() => {})
    get('/offers').then(setOffers).catch(() => {})
    if (id) {
      get('/sales/' + id).then((d) => {
        setS(d); setCust(d.customer)
        setLines(d.lines.map((l) => ({ ...l, qty: Number(l.qty), rate: Number(l.rate), gst_rate: Number(l.gst_rate) })))
        if (d.borewell) { setBore(d.borewell); setWithBore(true) }
      }).catch((e) => setErr(e.message))
    } else {
      const est = sp.get('type') === 'estimate'
      setS({ doc_type: est ? 'estimate' : 'invoice', bill_type: 'GST', status: 'final', sale_date: today(), due_date: addDays(today(), 15) })
      if (sp.get('customer_id')) get('/customers/' + sp.get('customer_id')).then(setCust)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  const t = useMemo(() => computeTotals(lines, s?.bill_type), [lines, s?.bill_type])
  const paidNow = Number(pay.Cash || 0) + Number(pay.UPI || 0)
  const alreadyPaid = Number(s?.paid || 0)
  const balance = t.total - alreadyPaid - paidNow

  const addDrilling = () => {
    const depth = Number(bore.depth_ft || 0)
    if (!bore.size || !depth) return toast('Pehle bore size aur depth daalein', 'err')
    const dl = drillingLines(bore.size, depth, settings?.drilling_slabs || {}, settings?.drilling_hsn, settings?.drilling_gst)
    if (!dl.length) return toast('Is size ka rate Settings me nahi hai', 'err')
    setLines([...dl, ...lines.filter((l) => !l.drill && l.description)].concat(lines.some((l) => !l.drill && l.description) ? [] : [blankLine()]))
  }

  const onScan = (r) => {
    const ls = scanLines(r)
    setS((x) => ({ ...x, sale_date: r.bill_date || x.sale_date, bill_type: r.bill_type || x.bill_type, notes: [x.notes, r.notes].filter(Boolean).join('\n') }))
    setLines(ls)
    if (Number(r.paid_amount) > 0) setPay((x) => ({ ...x, Cash: String(r.paid_amount) }))
    if (r.match) get('/customers/' + r.match.id).then(setCust).catch(() => {})
    const calc = computeTotals(ls, r.bill_type).total
    const off = Number(r.total) > 0 && Math.abs(calc - Number(r.total)) > 1
    toast(!r.match && r.party_name ? `${ls.length} item bhar gaye — customer "${r.party_name}${r.party_mobile ? ' ' + r.party_mobile : ''}" list me nahi mila, chunein ya naya banayein`
      : off ? `${ls.length} item bhar gaye — bill total ${inr(r.total)} hai, hisab ${inr(calc)} aa raha, check karein` : `${ls.length} item bhar gaye ✓ check karke save karein`,
      off || (!r.match && r.party_name) ? 'err' : undefined)
  }

  const save = async (status) => {
    if (!cust) return setErr('Customer chunein')
    setBusy(true); setErr('')
    try {
      const body = {
        ...s, status: status || s.status, customer_id: cust.id, lines,
        borewell: withBore ? bore : null,
        payments: Object.entries(pay).filter(([, a]) => Number(a) > 0).map(([mode, amount]) => ({ mode, amount })),
      }
      const r = id ? await put('/sales/' + id, body) : await post('/sales', body)
      toast((r.doc_type === 'estimate' ? 'Estimate ' : 'Bill ') + r.bill_no + ' save ho gaya')
      nav('/bills/sale/' + r.id, { replace: true })
    } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }

  if (!s) return <><TopBar title="Sales entry" /><div className="content"><ErrorBox error={err} /><Loading /></div></>
  const est = s.doc_type === 'estimate'
  return (
    <>
      <TopBar title={id ? `Edit ${s.bill_no}` : est ? 'Estimate / quotation' : 'Sales entry — borewell + pump'} sub="Drilling, casing, pump, cable & fittings" />
      <div className="content">
        <div className="card">
          {!id && <ScanBill kind="sale" onResult={onScan} />}
          <div className="grid g4">
            <div style={{ gridColumn: 'span 2' }}><CustomerPicker value={cust} onChange={setCust} /></div>
            <Input label="Date" type="date" value={s.sale_date} onChange={set('sale_date')} />
            <Select label="Bill type" value={s.bill_type} onChange={set('bill_type')} options={[{ value: 'GST', label: 'GST' }, { value: 'NONGST', label: 'Non-GST (kachha)' }]} placeholder="" />
            {!id && <Select label="Document" value={s.doc_type} onChange={set('doc_type')} options={[{ value: 'invoice', label: 'Bill / invoice' }, { value: 'estimate', label: 'Estimate / quotation' }]} placeholder="" />}
            <Input label="Work (short)" placeholder="Borewell 280 ft + 2 HP pump" value={s.work} onChange={set('work')} />
            <Select label="Offer se aaya?" value={s.offer_id || ''} onChange={set('offer_id')} options={offers.map((o) => ({ value: o.id, label: o.title }))} placeholder="—" />
          </div>

          <div className="form-sec">
            <label className="row" style={{ cursor: 'pointer' }}><input type="checkbox" checked={withBore} onChange={(e) => setWithBore(e.target.checked)} /> Borewell / pump details (customer file me save hoga)</label>
          </div>
          {withBore && (
            <>
              <div className="grid g4">
                <div className="field" style={{ gridColumn: 'span 2' }}><span>Bore size</span><Chips options={m.borewell_size || []} value={bore.size} onChange={(v) => setBore({ ...bore, size: v })} /></div>
                <Input label="Depth (ft)" type="number" value={bore.depth_ft} onChange={(v) => setBore({ ...bore, depth_ft: v })} />
                <div className="field"><span>&nbsp;</span><button className="btn" onClick={addDrilling}>⚡ Slab-wise drilling rate lagayein</button></div>
                <Input label="Casing (ft)" type="number" value={bore.casing_ft} onChange={(v) => setBore({ ...bore, casing_ft: v })} />
                <Select label="Casing type" value={bore.casing_type} onChange={(v) => setBore({ ...bore, casing_type: v })} options={m.casing_type || []} />
                <Input label="Water flow" value={bore.water_flow} onChange={(v) => setBore({ ...bore, water_flow: v })} />
                <Input label="Drilled on" type="date" value={bore.drilled_on || s.sale_date} onChange={(v) => setBore({ ...bore, drilled_on: v })} />
                <Input label="Pump HP" value={bore.pump_hp} onChange={(v) => setBore({ ...bore, pump_hp: v })} />
                <Input label="Pump details" value={bore.pump_details} onChange={(v) => setBore({ ...bore, pump_details: v })} />
                <Input label="Cable (m)" type="number" value={bore.cable_m} onChange={(v) => setBore({ ...bore, cable_m: v })} />
                <Input label="Pump service due" type="date" value={bore.service_due} onChange={(v) => setBore({ ...bore, service_due: v })} />
              </div>
            </>
          )}

          <div className="form-sec">Items / work</div>
          <LinesEditor lines={lines} setLines={setLines} billType={s.bill_type} />

          <div className="grid g2 mt" style={{ alignItems: 'start' }}>
            <div className="grid">
              {!est && (
                <div className="grid g3 keep2">
                  <Input label="Paid now — Cash" type="number" inputMode="decimal" value={pay.Cash} onChange={(v) => setPay({ ...pay, Cash: v })} />
                  <Input label="Paid now — UPI" type="number" inputMode="decimal" value={pay.UPI} onChange={(v) => setPay({ ...pay, UPI: v })} />
                  <Input label="Payment due date" type="date" value={s.due_date} onChange={set('due_date')} />
                </div>
              )}
              <Text label="Notes (bill par chhapega)" value={s.notes} onChange={set('notes')} placeholder={settings?.bill_terms} />
            </div>
            <TotalsBox t={t} billType={s.bill_type}>
              {!est && <>
                {alreadyPaid > 0 && <><span>Pehle mila</span><span className="right">{inr(alreadyPaid)}</span></>}
                <span>Paid now (cash + UPI)</span><span className="right">{inr(paidNow)}</span>
                <span className="bold">Balance</span><span className={'right bold ' + (balance > 0 ? 'red' : 'green')}>{inr(balance)}</span>
              </>}
            </TotalsBox>
          </div>

          <div className="mt"><ErrorBox error={err} /></div>
          <div className="row wrap mt" style={{ justifyContent: 'flex-end' }}>
            <button className="btn" onClick={() => nav(-1)}>Cancel</button>
            {!est && <button className="btn" disabled={busy} onClick={() => save('draft')}>Draft save</button>}
            <button className="btn primary" disabled={busy} onClick={() => save('final')}>{busy ? 'Save…' : est ? 'Save estimate' : 'Save & make bill'}</button>
          </div>
        </div>
      </div>
    </>
  )
}
