import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { del, downloadUrl, get, qs } from '../lib/api'
import { custCode, dmy, inr } from '../lib/format'
import { Badge, ErrorBox, Loading, TableFoot, useDebounced, useLoad, useMasters, usePaged, useToast } from '../components/ui'
import { TopBar } from '../components/Layout'
import { BorewellForm, CustomerForm } from '../components/CustomerForm'

export default function Customers() {
  const { id } = useParams()
  const nav = useNavigate()
  const m = useMasters()
  const [search, setSearch] = useState('')
  const [f, setF] = useState({ village: '', type: '', balance: '', service: '' })
  const [page, setPage] = useState(1)
  const [per, setPer] = useState(10)
  const [adding, setAdding] = useState(false)
  const ds = useDebounced(search)
  const params = { search: ds, ...f, page, per }
  const list = useLoad(() => get('/customers' + qs(params)), [ds, f.village, f.type, f.balance, f.service, page, per])
  const villages = useLoad(() => get('/customers/villages'), [])
  useEffect(() => { setPage(1) }, [ds, f.village, f.type, f.balance, f.service])
  const d = list.data

  return (
    <>
      <TopBar title="Customers" sub={d ? `${d.summary.customers.toLocaleString('en-IN')} customers · ${d.summary.borewells.toLocaleString('en-IN')} borewells` : ''} />
      <div className="content">
        <div className="filters">
          <div className="search"><input className="input" placeholder="Search name, mobile, village" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
          <select className="input" value={f.village} onChange={(e) => setF({ ...f, village: e.target.value })}>
            <option value="">Village ▾</option>{Object.keys(villages.data || {}).map((v) => <option key={v}>{v}</option>)}
          </select>
          <select className="input" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}>
            <option value="">Type ▾</option>{(m.customer_type || []).map((v) => <option key={v}>{v}</option>)}
          </select>
          <select className="input" value={f.balance} onChange={(e) => setF({ ...f, balance: e.target.value })}>
            <option value="">Balance due ▾</option><option value="due">Baki hai</option><option value="clear">Clear</option>
          </select>
          <select className="input" value={f.service} onChange={(e) => setF({ ...f, service: e.target.value })}>
            <option value="">Service due ▾</option><option value="due">Next 30 days</option>
          </select>
          <a className="btn hide-m" href={downloadUrl('/customers/export', { search: ds, ...f })}>⬇ Export to Excel</a>
          <button className="btn primary" onClick={() => setAdding(true)}>＋ Add customer</button>
        </div>
        <ErrorBox error={list.error} />
        <div className="split">
          <div className={'card' + (id ? ' hide-m' : '')}>
            <div className="card-h"><h3>Customer list</h3></div>
            <div className="tbl-wrap">
              <table className="tbl">
                <thead><tr><th>Customer</th><th className="hide-m">ID</th><th>Mobile</th><th>Village</th><th className="hide-m">Borewells</th><th className="hide-m">Last work</th><th className="num">Balance</th></tr></thead>
                <tbody>
                  {d?.rows.map((c) => (
                    <tr key={c.id} className={'click' + (String(c.id) === id ? ' sel' : '')} onClick={() => nav('/customers/' + c.id)}>
                      <td className="bold">{c.name}</td><td className="hide-m muted">{custCode(c.id)}</td><td className="nowrap">{c.mobile || '—'}</td><td>{c.village || '—'}</td>
                      <td className="hide-m">{c.borewells}</td><td className="hide-m nowrap">{dmy(c.last_work)}</td>
                      <td className={'num ' + (Number(c.balance) > 0 ? 'red bold' : '')}>{inr(c.balance)}</td>
                    </tr>
                  ))}
                  {d && !d.rows.length && <tr><td colSpan={7} className="empty">Koi customer nahi mila</td></tr>}
                </tbody>
              </table>
            </div>
            {d && <TableFoot page={page} per={per} total={d.total} onPage={setPage} onPer={(n) => { setPer(n); setPage(1) }} />}
          </div>
          {id ? <CustomerProfile id={id} onChanged={list.reload} onClose={() => nav('/customers')} /> :
            <div className="card hide-m"><div className="empty">👈 Profile dekhne ke liye customer chunein</div></div>}
        </div>
      </div>
      {adding && <CustomerForm onClose={() => setAdding(false)} onSaved={(nid) => { setAdding(false); list.reload(); nav('/customers/' + nid) }} />}
    </>
  )
}

function CustomerProfile({ id, onChanged, onClose }) {
  const toast = useToast()
  const nav = useNavigate()
  const { data: c, error, loading, reload } = useLoad(() => get('/customers/' + id), [id])
  const [edit, setEdit] = useState(false)
  const [bw, setBw] = useState(null)
  const hist = usePaged(c?.history || [], 5)
  if (error) return <ErrorBox error={error} />
  if (loading && !c) return <div className="card"><Loading /></div>
  const refresh = () => { reload(); onChanged() }
  const remove = async () => {
    if (!window.confirm('Customer delete karein?')) return
    try { await del('/customers/' + id); toast('Delete ho gaya'); onChanged(); onClose() } catch (e) { toast(e.message, 'err') }
  }
  return (
    <div className="grid">
      <div className="card profile">
        <div className="row"><button className="btn sm show-m" onClick={onClose}>‹ List</button><div className="spacer" />
          <button className="btn sm" onClick={() => setEdit(true)}>✎ Edit</button>
          <button className="btn sm danger" onClick={remove}>Delete</button></div>
        <h2 className="mt">{c.name}</h2>
        <div className="muted small">{c.mobile || '—'}{c.village ? ' · Village ' + c.village : ''}{c.block ? ' · Block ' + c.block : ''}</div>
        <div className="pills">
          <Badge tone="blue">{c.type}{c.land ? ' · ' + c.land : ''}</Badge>
          <Badge>{c.borewells} borewells</Badge>
          {Number(c.balance) > 0 && <Badge tone="red">Baki {inr(c.balance)}</Badge>}
          {c.father_name && <Badge>पिता: {c.father_name}</Badge>}
        </div>
        <div className="row wrap">
          <Link className="btn sm primary" to={`/sales/new?customer_id=${c.id}`}>🛠 Sales entry</Link>
          <Link className="btn sm" to={`/certificates/new?customer_id=${c.id}`}>📜 Certificate</Link>
          {c.mobile && <a className="btn sm green" href={`https://wa.me/91${String(c.mobile).replace(/\D/g, '').slice(-10)}`} target="_blank" rel="noreferrer">💬 WhatsApp</a>}
          {c.mobile && <a className="btn sm" href={`tel:${c.mobile}`}>📞 Call</a>}
        </div>

        {c.borewells_list.map((b, i) => (
          <div className="bw" key={b.id}>
            <div className="bw-h">Borewell {c.borewells_list.length - i} · {dmy(b.drilled_on, 'long').slice(3)}
              <div className="spacer" />{b.cert_no ? <Badge tone="green">Certificate {b.cert_no}</Badge> : <Badge>Old</Badge>}
              <button className="btn sm" onClick={() => setBw(b)}>✎</button></div>
            <div className="kv">
              <span>Depth / size</span><span>{b.depth_ft ? b.depth_ft + ' ft' : '—'}{b.size ? ' · ' + b.size : ''}{b.casing_ft ? ` · casing ${b.casing_ft} ft` : ''}</span>
              <span>Water</span><span>{b.water_flow ? b.water_flow + ' flow' : '—'}{b.static_level_ft ? ` · static level ${b.static_level_ft} ft` : ''}</span>
              <span>Pump</span><span>{b.pump_details || (b.pump_hp ? b.pump_hp + ' HP' : '—')}{b.cable_m && !/cable|केबल/i.test(b.pump_details || '') ? ` · ${b.cable_m} m cable` : ''}{b.service_due ? ` · service due ${dmy(b.service_due)}` : ''}</span>
              {b.lat && <><span>GPS</span><span><a href={`https://maps.google.com/?q=${b.lat},${b.lng}`} target="_blank" rel="noreferrer">📍 {Number(b.lat).toFixed(4)}, {Number(b.lng).toFixed(4)} — Google Maps</a></span></>}
            </div>
          </div>
        ))}
        <button className="btn sm mt" onClick={() => setBw({})}>＋ Borewell jodein</button>
      </div>

      <div className="card">
        <div className="card-h"><h3>Work & payment history — {c.name}</h3></div>
        <div className="tbl-wrap">
          <table className="tbl">
            <thead><tr><th>Date</th><th>Bill</th><th>Work</th><th className="num">Amount</th><th className="num">Paid</th><th className="num">Balance</th></tr></thead>
            <tbody>
              {hist.rows.map((h) => (
                <tr key={h.id} className="click" onClick={() => nav('/bills/sale/' + h.id)}>
                  <td className="nowrap">{dmy(h.sale_date)}</td><td className="nowrap">{h.bill_no}{h.doc_type === 'estimate' && <> <Badge tone="blue">Est.</Badge></>}{h.status === 'cancelled' && <> <Badge tone="red">Cancelled</Badge></>}</td>
                  <td>{h.work}</td><td className="num">{inr(h.total)}</td><td className="num">{inr(h.paid)}</td><td className={'num ' + (h.balance > 0 && h.doc_type === 'invoice' ? 'red bold' : '')}>{inr(h.balance)}</td>
                </tr>
              ))}
              {!c.history.length && <tr><td colSpan={6} className="empty">Abhi koi bill nahi</td></tr>}
            </tbody>
          </table>
        </div>
        <TableFoot {...hist.foot} />
      </div>
      {edit && <CustomerForm customer={c} onClose={() => setEdit(false)} onSaved={() => { setEdit(false); refresh() }} />}
      {bw && <BorewellForm customerId={c.id} borewell={bw.id ? bw : null} onClose={() => setBw(null)} onSaved={() => { setBw(null); refresh() }} />}
    </div>
  )
}
