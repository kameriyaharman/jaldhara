import { useEffect, useState } from 'react'
import { get, post, put } from '../lib/api'
import { ErrorBox, Input, Loading, Modal, Select, Text, useLoad, useSettings, useToast } from '../components/ui'
import { TopBar } from '../components/Layout'
import VideoUpload from '../components/VideoUpload'

const MASTER_LABELS = {
  machine_capacity: 'Machine capacity', borewell_size: 'Borewell size', submersible_setup: 'Submersible setup', strata: 'Strata (मिट्टी की परतें)',
  customer_type: 'Customer type', caste: 'जाति / वर्ग', block: 'Blocks', district: 'Districts', state: 'States', casing_type: 'Casing type', pay_mode: 'Payment modes',
}
const TABS = [['business', 'Business'], ['masters', 'Dropdown masters'], ['rates', 'Drilling rates'], ['messages', 'Messages'], ['whatsapp', 'WhatsApp API'], ['users', 'Users'], ['me', 'My password']]

function ListEditor({ value = [], onChange }) {
  const [v, setV] = useState('')
  return (
    <div>
      <div className="chips">{value.map((x, i) => <span key={i} className="chip">{x} <button className="x" style={{ fontSize: 13, marginLeft: 4 }} onClick={() => onChange(value.filter((_, j) => j !== i))}>✕</button></span>)}</div>
      <div className="row mt"><input className="input sm" style={{ maxWidth: 240 }} value={v} onChange={(e) => setV(e.target.value)} placeholder="+ add new" onKeyDown={(e) => { if (e.key === 'Enter' && v.trim()) { onChange([...value, v.trim()]); setV('') } }} />
        <button className="btn sm" onClick={() => { if (v.trim()) { onChange([...value, v.trim()]); setV('') } }}>Add</button></div>
    </div>
  )
}

function Users() {
  const toast = useToast()
  const { data, reload } = useLoad(() => get('/users'), [])
  const [f, setF] = useState(null)
  const save = async () => {
    try { if (f.id) await put('/users/' + f.id, f); else await post('/users', f); setF(null); reload(); toast('Saved') } catch (e) { toast(e.message, 'err') }
  }
  return (
    <div className="card">
      <div className="card-h"><h3>Users (staff login)</h3><div className="spacer" /><button className="btn primary sm" onClick={() => setF({ role: 'staff' })}>＋ User</button></div>
      <div className="tbl-wrap"><table className="tbl"><thead><tr><th>Name</th><th>Username</th><th>Role</th><th>Active</th><th></th></tr></thead>
        <tbody>{(data || []).map((u) => <tr key={u.id}><td>{u.name}</td><td>{u.username}</td><td>{u.role}</td><td>{Number(u.active) ? 'Yes' : 'No'}</td><td><button className="btn sm" onClick={() => setF({ ...u, password: '' })}>✎</button></td></tr>)}</tbody></table></div>
      <div className="small muted mt">Staff: sab entry kar sakte hain. Admin: settings, delete, bill cancel bhi.</div>
      {f && <Modal title={f.id ? 'User badlein' : 'Naya user'} onClose={() => setF(null)} footer={<button className="btn primary" onClick={save}>Save</button>}>
        <div className="grid g2">
          <Input label="Name" value={f.name} onChange={(v) => setF({ ...f, name: v })} />
          <Input label="Username" value={f.username} onChange={(v) => setF({ ...f, username: v })} disabled={!!f.id} />
          <Select label="Role" value={f.role} onChange={(v) => setF({ ...f, role: v })} options={['staff', 'admin']} placeholder="" />
          {f.id && <Select label="Active" value={String(f.active)} onChange={(v) => setF({ ...f, active: Number(v) })} options={[{ value: '1', label: 'Yes' }, { value: '0', label: 'No' }]} placeholder="" />}
          <Input label={f.id ? 'Naya password (khaali = same)' : 'Password'} type="password" value={f.password} onChange={(v) => setF({ ...f, password: v })} />
        </div>
      </Modal>}
    </div>
  )
}

function MyPassword() {
  const toast = useToast()
  const [f, setF] = useState({ current: '', new: '' })
  const [err, setErr] = useState('')
  const save = async () => { setErr(''); try { await post('/auth/password', f); setF({ current: '', new: '' }); toast('Password badal gaya') } catch (e) { setErr(e.message) } }
  return (
    <div className="card" style={{ maxWidth: 420 }}>
      <div className="grid">
        <Input label="Current password" type="password" value={f.current} onChange={(v) => setF({ ...f, current: v })} />
        <Input label="New password" type="password" value={f.new} onChange={(v) => setF({ ...f, new: v })} />
        <ErrorBox error={err} /><button className="btn primary" onClick={save}>Change password</button>
      </div>
    </div>
  )
}

export default function Settings({ user }) {
  const toast = useToast()
  const { settings, reload } = useSettings()
  const [tab, setTab] = useState('business')
  const [f, setF] = useState(null)
  useEffect(() => { if (settings) setF(settings) }, [settings])
  const admin = user.role === 'admin'
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }))
  const save = async () => { try { await put('/settings', f); await reload(); toast('Settings save ho gayi') } catch (e) { toast(e.message, 'err') } }
  if (!f) return <><TopBar title="Settings" /><Loading /></>
  const saveBtn = admin && !['users', 'me'].includes(tab) && <div className="row mt" style={{ justifyContent: 'flex-end' }}><button className="btn primary" onClick={save}>Save settings</button></div>
  const slabs = f.drilling_slabs || {}
  return (
    <>
      <TopBar title="Settings" sub={admin ? 'Business details, dropdowns, rates, messages' : 'Sirf admin badal sakta hai'} />
      <div className="content">
        <div className="chips mb">{TABS.filter(([k]) => admin || k === 'me').map(([k, l]) => <button key={k} className={'chip' + (tab === k ? ' on' : '')} onClick={() => setTab(k)}>{l}</button>)}</div>
        {tab === 'business' && (
          <div className="card">
            <div className="grid g3">
              <Input label="Business name (English)" value={f.business_name} onChange={set('business_name')} />
              <Input label="नाम (हिंदी)" value={f.business_name_hi} onChange={set('business_name_hi')} />
              <Input label="GSTIN" value={f.gstin} onChange={set('gstin')} />
              <Input label="MSME / Udyam" value={f.msme} onChange={set('msme')} />
              <Input label="Mobiles" value={f.mobiles} onChange={set('mobiles')} />
              <Input label="State / code" value={f.state} onChange={set('state')} />
              <Input label="State code (GST)" value={f.state_code} onChange={set('state_code')} />
              <Input label="UPI ID (payment QR)" value={f.upi_id} onChange={set('upi_id')} placeholder="jaldhara@okicici" />
              <Input label="UPI name" value={f.upi_name} onChange={set('upi_name')} />
            </div>
            <div className="grid g2 mt">
              <Text label="पता (हिंदी)" value={f.address_hi} onChange={set('address_hi')} />
              <Text label="Address (English)" value={f.address_en} onChange={set('address_en')} />
              <Text label="Letterhead tagline" value={f.tagline_hi} onChange={set('tagline_hi')} />
              <Text label="Bank details (bill par)" value={f.bank_details} onChange={set('bank_details')} />
              <Input label="Letterhead note 1" value={f.note1_hi} onChange={set('note1_hi')} />
              <Input label="Letterhead note 2" value={f.note2_hi} onChange={set('note2_hi')} />
              <Input label="Slogan" value={f.slogan_hi} onChange={set('slogan_hi')} />
              <Input label="Bill terms" value={f.bill_terms} onChange={set('bill_terms')} />
            </div>
            <div className="grid g4 mt">
              <Input label="Sale bill prefix" value={f.prefix_sale} onChange={set('prefix_sale')} />
              <Input label="Estimate prefix" value={f.prefix_estimate} onChange={set('prefix_estimate')} />
              <Input label="Job prefix" value={f.prefix_job} onChange={set('prefix_job')} />
              <Input label="Certificate prefix" value={f.prefix_cert} onChange={set('prefix_cert')} />
            </div>
            <div className="grid g3 mt">
              <VideoUpload label="Scanned letterhead header (optional — image upload karein to certificate par yahi chhapega)" accept="image/*" value={f.letterhead_image} onChange={set('letterhead_image')} />
              <VideoUpload label="Left side photo — borewell machine (khaali chhodein to default chitra)" accept="image/*" value={f.side_image_left} onChange={set('side_image_left')} />
              <VideoUpload label="Right side photo — motor pump (khaali chhodein to default chitra)" accept="image/*" value={f.side_image_right} onChange={set('side_image_right')} />
            </div>
            <div className="form-sec">Certificate print — chhape hue letterhead kagaz par (F4)</div>
            <div className="small muted" style={{ marginBottom: 8 }}>Kagaz ke upar se kitne millimeter niche chhapna hai. Print thoda upar aaye to number badhaiye, niche aaye to ghataiye.</div>
            <div className="grid g4">
              <Select label="Default print" value={f.cert_print_mode} onChange={set('cert_print_mode')} placeholder="" options={[{ value: 'letterhead', label: 'Chhape letterhead par' }, { value: 'full', label: 'Saada kagaz (poora design)' }]} />
              <Input label="Krmank / dinank line (mm upar se)" type="number" value={f.lh_meta_top} onChange={set('lh_meta_top')} />
              <Input label="Krmank — baayein se (mm)" type="number" value={f.lh_no_left} onChange={set('lh_no_left')} />
              <Input label="Dinank — daayein se (mm)" type="number" value={f.lh_date_right} onChange={set('lh_date_right')} />
              <Input label="Likhai shuru (mm upar se)" type="number" value={f.lh_content_top} onChange={set('lh_content_top')} />
              <Input label="Niche khaali jagah (mm)" type="number" value={f.lh_content_bottom} onChange={set('lh_content_bottom')} />
              <Input label="QR code (mm upar se)" type="number" value={f.lh_qr_top} onChange={set('lh_qr_top')} />
            </div>
            {saveBtn}
          </div>
        )}
        {tab === 'masters' && (
          <div className="card">
            <div className="grid g2">
              {Object.entries(MASTER_LABELS).map(([k, l]) => (
                <div key={k} className="field"><span>{l}</span><ListEditor value={f.masters[k] || []} onChange={(v) => setF({ ...f, masters: { ...f.masters, [k]: v } })} /></div>
              ))}
            </div>
            {saveBtn}
          </div>
        )}
        {tab === 'rates' && (
          <div className="card">
            <div className="small muted mb">Drilling rate per foot, slab-wise. Sales entry me "⚡ Slab-wise drilling rate" dabane par yahi lagta hai.</div>
            <div className="grid g3">
              <Input label="Drilling HSN/SAC" value={f.drilling_hsn} onChange={set('drilling_hsn')} />
              <Input label="Drilling GST %" value={f.drilling_gst} onChange={set('drilling_gst')} />
            </div>
            {(f.masters.borewell_size || []).map((size) => (
              <div key={size} className="bw">
                <div className="bw-h">{size}</div>
                {(slabs[size] || []).map((sl, i) => (
                  <div className="row mb" key={i}>
                    <input className="input sm" type="number" style={{ width: 90 }} value={sl[0]} onChange={(e) => { const n = structuredClone(slabs); n[size][i][0] = Number(e.target.value); set('drilling_slabs')(n) }} /> se
                    <input className="input sm" type="number" style={{ width: 90 }} value={sl[1]} onChange={(e) => { const n = structuredClone(slabs); n[size][i][1] = Number(e.target.value); set('drilling_slabs')(n) }} /> ft tak · ₹
                    <input className="input sm" type="number" style={{ width: 90 }} value={sl[2]} onChange={(e) => { const n = structuredClone(slabs); n[size][i][2] = Number(e.target.value); set('drilling_slabs')(n) }} /> / ft
                    <button className="btn sm" onClick={() => { const n = structuredClone(slabs); n[size].splice(i, 1); set('drilling_slabs')(n) }}>✕</button>
                  </div>
                ))}
                <button className="btn sm" onClick={() => { const n = structuredClone(slabs); const last = n[size]?.at(-1); n[size] = [...(n[size] || []), [last ? last[1] : 0, (last ? last[1] : 0) + 100, last ? last[2] : 100]]; set('drilling_slabs')(n) }}>＋ Slab</button>
              </div>
            ))}
            {saveBtn}
          </div>
        )}
        {tab === 'messages' && (
          <div className="card">
            <div className="small muted mb">Placeholders: {'{name} {business} {bill_no} {work} {balance} {total} {link} {cert_no}'}</div>
            <div className="grid">
              <Text label="Payment reminder (WhatsApp / SMS)" rows={6} value={f.reminder_template} onChange={set('reminder_template')} />
              <Text label="Bill message" rows={5} value={f.bill_template} onChange={set('bill_template')} />
              <Text label="Certificate message" rows={4} value={f.certificate_template} onChange={set('certificate_template')} />
            </div>
            {saveBtn}
          </div>
        )}
        {tab === 'whatsapp' && (
          <div className="card">
            <div className="small mb" style={{ lineHeight: 1.6 }}>
              Bina API ke: har reminder / offer ek tap me WhatsApp me khulta hai (free).<br />
              <b>Poori tarah automatic</b> bhejne ke liye Meta WhatsApp Cloud API ka token, phone number ID aur ek approved template (Hindi, 1 body variable) daalein. Phir cron roz apne aap reminders aur scheduled offers bhejega.
            </div>
            <div className="grid g3">
              <Input label="Access token" value={f.wa_api_token} onChange={set('wa_api_token')} />
              <Input label="Phone number ID" value={f.wa_phone_id} onChange={set('wa_phone_id')} />
              <Input label="Template name (optional)" value={f.wa_template} onChange={set('wa_template')} />
            </div>
            {saveBtn}
          </div>
        )}
        {tab === 'users' && admin && <Users />}
        {tab === 'me' && <MyPassword />}
      </div>
    </>
  )
}
