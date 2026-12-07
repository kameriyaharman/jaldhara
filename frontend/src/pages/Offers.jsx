import { useEffect, useState } from 'react'
import { get, post } from '../lib/api'
import { dmy, inr, lakh } from '../lib/format'
import { Badge, Chips, ErrorBox, Input, Loading, Modal, Select, TableFoot, Text, openLink, useLoad, useMasters, usePaged, useToast } from '../components/ui'
import { TopBar } from '../components/Layout'

const STATUS = [['sent', 'Sent'], ['delivered', 'Delivered'], ['replied', 'Reply aaya'], ['enquiry', 'Enquiry']]

function Recipients({ id, onClose }) {
  const toast = useToast()
  const { data: o, reload } = useLoad(() => get('/offers/' + id), [id])
  const pg = usePaged(o?.recipients_list || [], 25)
  const mark = async (r, status) => { try { await post(`/offers/${id}/recipients/${r.id}`, { status }); reload() } catch (e) { toast(e.message, 'err') } }
  const send = (r, sms) => { openLink(sms ? r.sms : r.whatsapp); if (r.status === 'pending') mark(r, 'sent') }
  const next = o?.recipients_list.find((r) => r.status === 'pending')
  return (
    <Modal wide title={o ? `${o.title} · ${o.recipients} customers` : 'Offer'} onClose={onClose}
      extra={next && <button className="btn green sm" onClick={() => send(next)}>💬 Agla bhejein: {next.name.split(' ')[0]}</button>}>
      {!o ? <Loading /> : (
        <>
          <div className="wa mb"><div className="bubble">{o.message}</div></div>
          <div className="tbl-wrap"><table className="tbl">
            <thead><tr><th>Customer</th><th>Village</th><th>Mobile</th><th>Status</th><th>Send</th></tr></thead>
            <tbody>{pg.rows.map((r) => (
              <tr key={r.id}>
                <td className="bold">{r.name}</td><td>{r.village}</td><td>{r.mobile}</td>
                <td><select className="input sm" value={r.status} onChange={(e) => mark(r, e.target.value)}><option value="pending">Pending</option>{STATUS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></td>
                <td className="nowrap"><button className="btn sm green" onClick={() => send(r)}>💬</button> <button className="btn sm" onClick={() => send(r, true)}>✉</button></td>
              </tr>
            ))}</tbody>
          </table></div>
          <TableFoot {...pg.foot} />
          <div className="small muted">Jab customer reply kare ya enquiry aaye to status badlein — results me dikhega. Sales entry me "Offer se aaya?" chunne par sale bhi is offer me judti hai.</div>
        </>
      )}
    </Modal>
  )
}

export default function Offers() {
  const toast = useToast()
  const m = useMasters()
  const groups = useLoad(() => get('/offers/groups'), [])
  const offers = useLoad(() => get('/offers'), [])
  const villages = useLoad(() => get('/customers/villages'), [])
  const [f, setF] = useState({ title: '', group_key: 'farmers', filters: { villages: [], types: [] }, channel: 'WhatsApp', message: '', valid_till: '', scheduled_at: '' })
  const [count, setCount] = useState(null)
  const [err, setErr] = useState('')
  const [open, setOpen] = useState(null)
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }))
  useEffect(() => {
    post('/offers/preview', { group_key: f.group_key, filters: f.filters }).then((r) => setCount(r.count)).catch(() => {})
  }, [f.group_key, f.filters])
  const pg = usePaged(offers.data || [], 10)

  const create = async () => {
    setErr('')
    try {
      const r = await post('/offers', f)
      toast(`Offer ban gaya — ${r.recipients} customers${r.sent_by_api ? `, ${r.sent_by_api} ko API se bheja` : ''}`)
      offers.reload(); setOpen(r.id)
      setF({ ...f, title: '', message: '' })
    } catch (e) { setErr(e.message) }
  }
  return (
    <>
      <TopBar title="Offer alerts" sub={offers.data ? `${offers.data.length} campaigns` : ''} />
      <div className="content">
        <div className="split">
          <div className="card">
            <div className="card-h"><h3>New offer alert</h3></div>
            <div className="grid g2">
              <Input label="Offer title" value={f.title} onChange={set('title')} placeholder="Rabi season pump offer" />
              <Input label="Valid till" type="date" value={f.valid_till} onChange={set('valid_till')} />
              <Select label="Send to" value={f.group_key} onChange={set('group_key')} placeholder="" options={(groups.data || []).map((g) => ({ value: g.key, label: g.label.replace('🎯 ', '') }))} />
              <div className="field"><span>Customers selected</span><div className="input bold" style={{ background: '#f6f9fc' }}>{count ?? '…'}</div></div>
              <Select label="Channel" value={f.channel} onChange={set('channel')} placeholder="" options={['WhatsApp', 'SMS', 'WhatsApp + SMS']} />
              <Input label="Send time (khaali = abhi)" type="datetime-local" value={f.scheduled_at} onChange={set('scheduled_at')} />
            </div>
            <div className="field mt"><span>Villages (khaali = sab)</span>
              <Chips multi options={Object.keys(villages.data || {})} value={f.filters.villages} onChange={(v) => setF({ ...f, filters: { ...f.filters, villages: v } })} /></div>
            <div className="field mt"><span>Customer type (khaali = sab)</span>
              <Chips multi options={m.customer_type || []} value={f.filters.types} onChange={(v) => setF({ ...f, filters: { ...f.filters, types: v } })} /></div>
            <div className="mt"><Text label="Message ({name} = customer ka naam)" rows={5} value={f.message} onChange={set('message')} placeholder={'🌾 रबी सीज़न ऑफर 🌾\n2 HP सबमर्सिबल पम्प + 100 मीटर केबल पर ₹2,000 की छूट।\n📞 कॉल करें — जलधारा बोरवेल्स एण्ड पम्प'} /></div>
            {f.message && <div className="wa mt"><div className="bubble">{f.message.replace('{name}', 'रमेश')}</div></div>}
            <div className="mt"><ErrorBox error={err} /></div>
            <div className="row mt" style={{ justifyContent: 'flex-end' }}>
              <button className="btn primary" disabled={!f.title || !f.message || !count} onClick={create}>Send offer</button>
            </div>
          </div>
          <div className="card">
            <div className="card-h"><h3>Customer groups</h3></div>
            {(groups.data || []).map((g) => (
              <div className="due-item click" key={g.key} style={{ cursor: 'pointer' }} onClick={() => setF({ ...f, group_key: g.key })}>
                <div className="nm">{g.label}</div><div className="amt" style={{ color: 'var(--blue)' }}>{g.count.toLocaleString('en-IN')}</div>
              </div>
            ))}
          </div>
        </div>
        <div className="card mt">
          <div className="card-h"><h3>Offer results</h3></div>
          <div className="tbl-wrap"><table className="tbl">
            <thead><tr><th>Offer</th><th>Sent on</th><th className="num">To</th><th className="num">Sent</th><th className="num">Replies</th><th className="num">Enquiries</th><th className="num">Sales</th></tr></thead>
            <tbody>
              {pg.rows.map((o) => (
                <tr key={o.id} className="click" onClick={() => setOpen(o.id)}>
                  <td className="bold">{o.title} {o.valid_till && o.valid_till < new Date().toISOString().slice(0, 10) && <Badge>Expired</Badge>}</td>
                  <td>{o.sent_at ? dmy(o.sent_at) : o.scheduled_at ? 'Scheduled ' + dmy(o.scheduled_at) : '—'}</td>
                  <td className="num">{o.recipients}</td><td className="num">{o.sent}</td><td className="num">{o.replies}</td><td className="num">{o.enquiries}</td>
                  <td className="num bold">{Number(o.sales) ? lakh(o.sales) : inr(0)}</td>
                </tr>
              ))}
              {offers.data && !offers.data.length && <tr><td colSpan={7} className="empty">Abhi koi offer nahi bheja</td></tr>}
            </tbody>
          </table></div>
          <TableFoot {...pg.foot} />
        </div>
      </div>
      {open && <Recipients id={open} onClose={() => { setOpen(null); offers.reload() }} />}
    </>
  )
}
