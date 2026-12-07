import { useEffect, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { get, post, put } from '../lib/api'
import { Chips, ErrorBox, Input, Loading, Select, Text, useMasters, useToast } from '../components/ui'
import { TopBar } from '../components/Layout'
import { CustomerPicker, GpsFields, VillageList } from '../components/CustomerForm'
import VideoUpload from '../components/VideoUpload'

const DEFAULT_STRATA = [{ from: 0, to: '', layer: '' }]

export default function CertificateForm() {
  const { id } = useParams()
  const [sp] = useSearchParams()
  const nav = useNavigate()
  const toast = useToast()
  const m = useMasters()
  const [f, setF] = useState(null)
  const [cust, setCust] = useState(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [people, setPeople] = useState({ dealers: [], operators: [] })
  useEffect(() => { get('/certificates/people').then(setPeople).catch(() => {}) }, [])
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }))

  const loadPrefill = async (params) => {
    const p = await get('/certificates/prefill?' + new URLSearchParams(params))
    setF((x) => ({ strata: DEFAULT_STRATA, ...(x || {}), ...p }))
    if (p.customer_id) setCust(await get('/customers/' + p.customer_id))
  }
  useEffect(() => {
    if (id) get('/certificates/' + id).then(async (c) => { setF({ ...c, strata: c.strata.length ? c.strata : DEFAULT_STRATA }); setCust(await get('/customers/' + c.customer_id)) }).catch((e) => setErr(e.message))
    else loadPrefill(Object.fromEntries(sp)).catch((e) => setErr(e.message))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  const pickCustomer = (c) => {
    setCust(c)
    if (c) loadPrefill({ customer_id: c.id })
    else setF((x) => ({ ...x, customer_id: null, borewell_id: null }))
  }
  const strata = f?.strata || []
  const setStrata = (i, k, v) => setF((x) => {
    const s = x.strata.map((r, j) => (j === i ? { ...r, [k]: v } : r))
    if (k === 'to' && i === s.length - 1 && v && Number(v) < Number(x.total_depth || 0)) s.push({ from: v, to: '', layer: '' })
    if (k === 'to' && s[i + 1]) s[i + 1] = { ...s[i + 1], from: v }
    return { ...x, strata: s }
  })

  const save = async () => {
    setBusy(true); setErr('')
    try {
      const body = { ...f, customer_id: cust?.id }
      const r = id ? await put('/certificates/' + id, body) : await post('/certificates', body)
      toast('Certificate save ho gaya — ' + r.cert_no)
      nav('/certificates/' + r.id, { replace: true })
    } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }

  if (!f) return <><TopBar title="जल क्षमता प्रमाण पत्र — entry" /><div className="content"><ErrorBox error={err} /><Loading /></div></>
  return (
    <>
      <TopBar title="जल क्षमता प्रमाण पत्र — entry" sub={`Water capacity certificate · ${f.cert_no || ''}${f.job_no ? ' · ' + f.job_no : ''}`} />
      <div className="content hi">
        <div className="card">
          <div className="form-sec">1. ग्राहक विवरण</div>
          <div className="grid g4">
            <div style={{ gridColumn: 'span 2' }}><CustomerPicker value={cust} onChange={pickCustomer} label="ग्राहक चुनें" /></div>
            <Input label="ग्राहक का नाम" auto value={f.c_name} onChange={set('c_name')} />
            <Input label="पिता का नाम" value={f.c_father} onChange={set('c_father')} />
            <Select label="जाति / वर्ग" value={f.c_caste} onChange={set('c_caste')} options={m.caste || []} allowNew />
            <Input label="मोबाइल" value={f.c_mobile} onChange={set('c_mobile')} inputMode="tel" />
            <Input label="गाँव" value={f.c_village} onChange={set('c_village')} list="villages" />
            <Select label="ब्लॉक" value={f.c_block} onChange={set('c_block')} options={m.block || []} allowNew />
            <Select label="जिला" value={f.c_district} onChange={set('c_district')} options={m.district || []} allowNew />
            <Select label="राज्य" value={f.c_state} onChange={set('c_state')} options={m.state || []} allowNew />
            <Input label="दिनांक" type="date" value={f.cert_date} onChange={set('cert_date')} />
            {id && <Input label="क्रमांक" value={f.cert_no} onChange={set('cert_no')} />}
            <Input label="डीलर का नाम" placeholder="टाइप करें" value={f.dealer_name} onChange={set('dealer_name')} list="dealers" />
            <Input label="ऑपरेटर का नाम" placeholder="टाइप करें" value={f.operator_name} onChange={set('operator_name')} list="operators" />
          </div>
          <datalist id="dealers">{people.dealers.map((n) => <option key={n} value={n} />)}</datalist>
          <datalist id="operators">{people.operators.map((n) => <option key={n} value={n} />)}</datalist>
          <VillageList />

          <div className="form-sec">2. बोरवेल विवरण</div>
          <div className="grid g4">
            <Input label="बोरवेल परमिट क्र." value={f.permit_no} onChange={set('permit_no')} />
            <Input label="खसरा क्र." value={f.khasra_no} onChange={set('khasra_no')} />
            <Input label="कुल गहराई (फीट)" type="number" value={f.total_depth} onChange={set('total_depth')} />
            <Input label="केसिंग पाइप" placeholder="40 फीट · PVC" value={f.casing} onChange={set('casing')} />
            <Input label="रिग घंटे" placeholder="4.5 घंटे" value={f.rig_hours} onChange={set('rig_hours')} />
            <Input label="डेवलपमेंट घंटे" placeholder="1 घंटा" value={f.dev_hours} onChange={set('dev_hours')} />
            <Input label="स्थिर जल स्तर" placeholder="85 फीट" value={f.static_level} onChange={set('static_level')} />
            <Input label="जल प्रवाह" placeholder='2 इंच · ~9,000 ली./घंटा' value={f.water_flow} onChange={set('water_flow')} />
            <Input label="पानी की गुणवत्ता" placeholder="साफ · TDS 420" value={f.water_quality} onChange={set('water_quality')} />
          </div>
          <GpsFields value={f} onChange={(lat, lng) => setF((x) => ({ ...x, lat, lng }))} />

          <div className="form-sec">3. मशीन · साइज · समर्सिबल</div>
          <div className="grid g3">
            <div className="field"><span>मशीन कैपेसिटी</span><Chips options={m.machine_capacity || []} value={f.machine_capacity} onChange={set('machine_capacity')} /></div>
            <div className="field"><span>बोरवेल साइज</span><Chips options={m.borewell_size || []} value={f.borewell_size} onChange={set('borewell_size')} /></div>
            <div className="field"><span>समर्सिबल सेटअप</span><Chips options={m.submersible_setup || []} value={f.submersible_setup} onChange={set('submersible_setup')} /></div>
          </div>
          <div className="mt" style={{ maxWidth: 460 }}><Input label="पम्प" placeholder="2 HP · 22 स्टेज · 200 मी. केबल" value={f.pump_details} onChange={set('pump_details')} /></div>

          <div className="form-sec">4. बोरवेल स्ट्रेटा (मिट्टी की परतें)</div>
          <div className="tbl-wrap" style={{ maxWidth: 720 }}>
            <table className="tbl"><thead><tr><th>से (फीट)</th><th>तक (फीट)</th><th>स्तर (Strata)</th><th></th></tr></thead>
              <tbody>{strata.map((s, i) => (
                <tr key={i}>
                  <td><input className="input sm" type="number" value={s.from} onChange={(e) => setStrata(i, 'from', e.target.value)} /></td>
                  <td><input className="input sm" type="number" value={s.to} onChange={(e) => setStrata(i, 'to', e.target.value)} /></td>
                  <td><Select value={s.layer} onChange={(v) => setStrata(i, 'layer', v)} options={m.strata || []} allowNew /></td>
                  <td><button className="btn sm" onClick={() => setF((x) => ({ ...x, strata: x.strata.filter((_, j) => j !== i) }))}>✕</button></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          <div className="row mt"><button className="btn sm" onClick={() => setF((x) => ({ ...x, strata: [...x.strata, { from: x.strata.at(-1)?.to || '', to: '', layer: '' }] }))}>＋ Layer jodein</button>
            <span className="small muted">Options: {(m.strata || []).join(' · ')} (+ add new)</span></div>

          <div className="form-sec">5. ड्रिलिंग & पम्प इंस्टॉलेशन वीडियो</div>
          <div className="vids">
            <VideoUpload label="बोरवेल ड्रिलिंग वीडियो" value={f.drilling_video} onChange={set('drilling_video')} capture="environment" />
            <VideoUpload label="पम्प इंस्टॉलेशन + पानी टेस्ट" value={f.pump_video} onChange={set('pump_video')} capture="environment" />
          </div>
          <div className="small muted mt">Videos customer file me save rehte hain; certificate ke QR se customer / bank / panchayat video dekh sakte hain.</div>

          <div className="mt"><Text label="टिप्पणी" value={f.remarks} onChange={set('remarks')} placeholder="बोरवेल में अच्छा जल स्रोत ___ फीट के बीच प्राप्त हुआ।" /></div>
          <div className="mt"><ErrorBox error={err} /></div>
          <div className="row mt" style={{ justifyContent: 'flex-end' }}>
            <button className="btn" onClick={() => nav(-1)}>Cancel</button>
            <button className="btn primary" disabled={busy || !cust} onClick={save}>{busy ? 'Save…' : 'Save & letterhead par certificate banayein'}</button>
          </div>
        </div>
      </div>
    </>
  )
}
