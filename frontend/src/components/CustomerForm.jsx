import { useEffect, useState } from 'react'
import { get, post, put } from '../lib/api'
import { custCode } from '../lib/format'
import { ErrorBox, Input, Modal, Select, Text, useDebounced, useMasters, useSettings } from './ui'

/** Add / edit a customer. onSaved(id). */
export function CustomerForm({ customer, onClose, onSaved, initialName = '' }) {
  const m = useMasters()
  const { settings } = useSettings()
  const [f, setF] = useState(customer || { name: initialName, type: 'Farmer', state: settings?.state || 'छत्तीसगढ़' })
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }))
  const save = async (allowDup = false) => {
    setBusy(true); setErr('')
    try {
      if (customer?.id) { await put('/customers/' + customer.id, f); onSaved(customer.id) }
      else { const r = await post('/customers', { ...f, allow_duplicate: allowDup }); onSaved(r.id) }
    } catch (e) {
      if (e.status === 409 && window.confirm(e.message + '\n\nPhir bhi naya customer banayein?')) return save(true)
      setErr(e.message)
    } finally { setBusy(false) }
  }
  return (
    <Modal title={customer?.id ? 'Customer badlein' : 'Naya customer'} onClose={onClose}
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={busy || !f.name} onClick={() => save()}>Save</button></>}>
      <div className="grid g2">
        <Input label="ग्राहक का नाम / Name *" value={f.name} onChange={set('name')} autoFocus />
        <Input label="पिता का नाम / Father" value={f.father_name} onChange={set('father_name')} />
        <Input label="Mobile" value={f.mobile} onChange={set('mobile')} inputMode="tel" />
        <Input label="Alternate mobile" value={f.alt_mobile} onChange={set('alt_mobile')} inputMode="tel" />
        <Select label="Type" value={f.type} onChange={set('type')} options={m.customer_type || []} allowNew />
        <Select label="जाति / वर्ग" value={f.caste} onChange={set('caste')} options={m.caste || []} allowNew />
        <Input label="गाँव / Village" value={f.village} onChange={set('village')} list="villages" />
        <Select label="ब्लॉक" value={f.block} onChange={set('block')} options={m.block || []} allowNew />
        <Select label="जिला" value={f.district} onChange={set('district')} options={m.district || []} allowNew />
        <Select label="राज्य" value={f.state} onChange={set('state')} options={m.state || []} allowNew />
        <Input label="Land (e.g. 12 bigha)" value={f.land} onChange={set('land')} />
        <Input label="GSTIN (if any)" value={f.gstin} onChange={set('gstin')} />
        <Input label="Birthday" type="date" value={f.birthday} onChange={set('birthday')} />
        <Input label="Address" value={f.address} onChange={set('address')} />
      </div>
      <div className="mt"><Text label="Notes" value={f.notes} onChange={set('notes')} /></div>
      <VillageList />
      <div className="mt"><ErrorBox error={err} /></div>
    </Modal>
  )
}

export function VillageList() {
  const [v, setV] = useState([])
  useEffect(() => { get('/customers/villages').then((r) => setV(Object.keys(r || {}))).catch(() => {}) }, [])
  return <datalist id="villages">{v.map((x) => <option key={x} value={x} />)}</datalist>
}

/** Borewell add / edit, with GPS capture. */
export function BorewellForm({ customerId, borewell, onClose, onSaved }) {
  const m = useMasters()
  const [f, setF] = useState(borewell || { drilled_on: new Date().toISOString().slice(0, 10) })
  const [err, setErr] = useState('')
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }))
  const save = async () => {
    try {
      if (borewell?.id) await put('/borewells/' + borewell.id, f)
      else await post(`/customers/${customerId}/borewells`, f)
      onSaved()
    } catch (e) { setErr(e.message) }
  }
  return (
    <Modal title={borewell?.id ? 'Borewell badlein' : 'Borewell jodein'} onClose={onClose}
      footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" onClick={save}>Save</button></>}>
      <div className="grid g3">
        <Input label="Drilled on" type="date" value={f.drilled_on} onChange={set('drilled_on')} />
        <Input label="Depth (ft)" type="number" value={f.depth_ft} onChange={set('depth_ft')} />
        <Select label="Size" value={f.size} onChange={set('size')} options={m.borewell_size || []} />
        <Input label="Casing (ft)" type="number" value={f.casing_ft} onChange={set('casing_ft')} />
        <Select label="Casing type" value={f.casing_type} onChange={set('casing_type')} options={m.casing_type || []} />
        <Input label="Water flow (e.g. 2&quot;)" value={f.water_flow} onChange={set('water_flow')} />
        <Input label="Static level (ft)" type="number" value={f.static_level_ft} onChange={set('static_level_ft')} />
        <Input label="Pump HP" value={f.pump_hp} onChange={set('pump_hp')} />
        <Input label="Pump details" value={f.pump_details} onChange={set('pump_details')} />
        <Input label="Cable (m)" type="number" value={f.cable_m} onChange={set('cable_m')} />
        <Input label="Pump installed on" type="date" value={f.pump_installed_on} onChange={set('pump_installed_on')} />
        <Input label="Service due" type="date" value={f.service_due} onChange={set('service_due')} />
      </div>
      <GpsFields value={f} onChange={(lat, lng) => setF((x) => ({ ...x, lat, lng }))} />
      <div className="mt"><ErrorBox error={err} /></div>
    </Modal>
  )
}

export function GpsFields({ value, onChange }) {
  const [msg, setMsg] = useState('')
  const capture = () => {
    if (!navigator.geolocation) return setMsg('Is device me GPS nahi hai')
    setMsg('Location le rahe hain…')
    navigator.geolocation.getCurrentPosition(
      (p) => { onChange(p.coords.latitude.toFixed(6), p.coords.longitude.toFixed(6)); setMsg(`✓ ±${Math.round(p.coords.accuracy)} m`) },
      (e) => setMsg('GPS nahi mila: ' + e.message), { enableHighAccuracy: true, timeout: 20000 })
  }
  return (
    <div className="row wrap mt" style={{ alignItems: 'flex-end' }}>
      <Input label="GPS latitude" value={value.lat} onChange={(v) => onChange(v, value.lng)} />
      <Input label="GPS longitude" value={value.lng} onChange={(v) => onChange(value.lat, v)} />
      <button type="button" className="btn" onClick={capture}>📍 Current location</button>
      {value.lat && value.lng && <a className="btn" target="_blank" rel="noreferrer" href={`https://maps.google.com/?q=${value.lat},${value.lng}`}>Map</a>}
      <span className="small muted">{msg}</span>
    </div>
  )
}

/** Search-as-you-type customer picker with quick add. */
export function CustomerPicker({ value, onChange, label = 'Customer' }) {
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [list, setList] = useState([])
  const [adding, setAdding] = useState(false)
  const dq = useDebounced(q, 250)
  useEffect(() => {
    if (!open) return
    get('/customers?per=12&search=' + encodeURIComponent(dq)).then((r) => setList(r.rows)).catch(() => {})
  }, [dq, open])
  if (value) {
    return (
      <div className="field"><span>{label} <em className="auto">⚡ auto</em></span>
        <div className="row"><div className="input" style={{ background: '#f6f9fc' }}><b>{value.name}</b> <span className="muted small">{custCode(value.id)} · {value.village || ''} · {value.mobile || ''}</span></div>
          <button type="button" className="btn sm" onClick={() => onChange(null)}>Badlein</button></div>
      </div>
    )
  }
  return (
    <div className="field rel"><span>{label}</span>
      <div className="search"><input className="input" placeholder="Naam, mobile ya gaon likhein…" value={q} onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 200)} onChange={(e) => setQ(e.target.value)} /></div>
      {open && (
        <div className="suggest">
          {list.map((c) => <div key={c.id} onMouseDown={() => onChange(c)}><b>{c.name}</b> <span className="muted small">{c.village} · {c.mobile}</span></div>)}
          <div onMouseDown={() => setAdding(true)} style={{ color: 'var(--blue)', fontWeight: 700 }}>＋ Naya customer{q ? `: "${q}"` : ''}</div>
        </div>
      )}
      {adding && <CustomerForm initialName={q} onClose={() => setAdding(false)} onSaved={async (id) => { setAdding(false); onChange(await get('/customers/' + id)) }} />}
    </div>
  )
}
