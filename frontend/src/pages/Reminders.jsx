import { useState } from 'react'
import { Link } from 'react-router-dom'
import { get, post, put } from '../lib/api'
import { dmy, inr } from '../lib/format'
import { Badge, ErrorBox, Input, Loading, Modal, Stat, TableFoot, Text, openLink, useLoad, usePaged, useToast } from '../components/ui'
import { TopBar, useUser } from '../components/Layout'

const RULES = [
  ['on_due', 'First reminder on due date'],
  ['every_7', 'Every 7 days after due date'],
  ['owner_30', 'After 30 days — remind owner to call'],
  ['harvest', 'Harvest season — soft reminder to farmers (Mar / Oct)'],
]

function SendModal({ row, onClose, onSent }) {
  const toast = useToast()
  const { data, error } = useLoad(() => get(`/reminders/${row.id}/preview`), [row.id])
  const [msg, setMsg] = useState(null)
  const [promise, setPromise] = useState(row.promise_date || '')
  const text = msg ?? data?.message ?? ''
  const send = async (channel) => {
    try {
      const r = await post(`/reminders/${row.id}/send`, { channel, message: text })
      if (channel === 'Call') window.location.href = 'tel:' + row.customer_mobile
      else openLink(channel === 'SMS' ? r.sms : r.whatsapp)
      onSent()
    } catch (e) { toast(e.message, 'err') }
  }
  const savePromise = async () => { await post(`/reminders/${row.id}/promise`, { promise_date: promise }); toast('Promise date save'); onSent(true) }
  return (
    <Modal title={`Reminder · ${row.customer_name}`} onClose={onClose}
      footer={<><button className="btn" onClick={() => send('Call')}>📞 Call</button><button className="btn" onClick={() => send('SMS')}>✉ SMS</button><button className="btn green" onClick={() => send('WhatsApp')}>💬 WhatsApp bhejein</button></>}>
      <ErrorBox error={error} />
      {!data ? <Loading /> : (
        <>
          <div className="small muted mb">Bill {row.bill_no} · {inr(row.total)} · paid {inr(row.paid)} · <b className="red">baki {inr(row.balance)}</b> · {row.days} days</div>
          <div className="wa mb"><div className="bubble">{text}</div></div>
          <Text label="Message (badal sakte hain)" value={text} onChange={setMsg} rows={6} />
          <div className="row mt" style={{ alignItems: 'flex-end' }}>
            <Input label="Customer ne kab dene ka promise kiya?" type="date" value={promise} onChange={setPromise} />
            <button className="btn" onClick={savePromise}>Save promise</button>
          </div>
          {data.history.length > 0 && <div className="small muted mt">Pehle bheje: {data.history.map((h) => `${dmy(h.sent_at)} (${h.channel})`).join(', ')}</div>}
        </>
      )}
    </Modal>
  )
}

/** Step through many reminders: one tap each (WhatsApp needs a tap per message without the paid API). */
function BulkModal({ list, onClose, onDone }) {
  const [i, setI] = useState(0)
  const row = list[i]
  const send = async () => {
    const r = await post(`/reminders/${row.id}/send`, { channel: 'WhatsApp', rule: 'bulk' })
    openLink(r.whatsapp)
    if (i + 1 >= list.length) { onDone(); onClose() } else setI(i + 1)
  }
  if (!row) return null
  return (
    <Modal title={`Send to all overdue · ${i + 1} / ${list.length}`} onClose={() => { onDone(); onClose() }}
      footer={<><button className="btn" onClick={() => (i + 1 >= list.length ? (onDone(), onClose()) : setI(i + 1))}>Skip</button><button className="btn green" onClick={send}>💬 Send to {row.customer_name.split(' ')[0]}</button></>}>
      <div className="bold">{row.customer_name} · {row.customer_village}</div>
      <div className="small muted">{row.bill_no} · baki <b className="red">{inr(row.balance)}</b> · {row.days} days</div>
      <div className="progress mt"><div style={{ width: ((i) / list.length) * 100 + '%' }} /></div>
      <div className="small muted mt">Har message WhatsApp me khulega — "Send" dabakar wapas aayein, phir agla.</div>
    </Modal>
  )
}

export default function Reminders() {
  const toast = useToast()
  const { user } = useUser()
  const [sendRow, setSendRow] = useState(null)
  const [bulk, setBulk] = useState(null)
  const { data: d, error, reload } = useLoad(() => get('/reminders'), [])
  const pg = usePaged(d?.rows || [], 10)
  const sp = usePaged(d?.suppliers || [], 5)
  const toggleRule = async (k) => {
    try { await put('/reminders/rules', { [k]: !d.rules[k] }); reload() } catch (e) { toast(e.message, 'err') }
  }
  const today = new Date().toISOString().slice(0, 10)
  return (
    <>
      <TopBar title="Payment reminders" sub="Customer dues & supplier dues">
        {d && <button className="btn green" onClick={() => setBulk(d.rows.filter((r) => r.days >= 30 && r.customer_mobile))}>💬 Send to all overdue</button>}
      </TopBar>
      <div className="content">
        <ErrorBox error={error} />
        {!d ? <Loading /> : (
          <>
            <div className="stats s4">
              <Stat icon="⏳" label="Total to collect" value={inr(d.stats.to_collect)} foot={`${d.stats.customers} customers`} tone="#fff4e0" />
              <Stat icon="📅" label="Overdue 30+ days" value={inr(d.stats.overdue)} foot={`${d.stats.overdue_customers} customers`} tone="#fde8ea" />
              <Stat icon="✅" label="Collected this month" value={inr(d.stats.collected_month)} foot="After reminders" tone="#e7f5ea" />
              <Stat icon="🏭" label="Pay to suppliers" value={inr(d.stats.supplier_due)} foot={`${d.stats.supplier_bills} bills`} tone="#f1ebfb" />
            </div>
            <div className="card mt">
              <div className="card-h"><h3>Pending payments</h3></div>
              <div className="tbl-wrap"><table className="tbl">
                <thead><tr><th>Customer</th><th className="hide-m">Village</th><th>Bill</th><th className="num hide-m">Bill amt</th><th className="num hide-m">Paid</th><th className="num">Balance</th><th className="num">Days</th><th className="hide-m">Last reminder</th><th>Action</th></tr></thead>
                <tbody>
                  {pg.rows.map((r) => (
                    <tr key={r.id}>
                      <td className="bold">{r.customer_name}</td><td className="hide-m">{r.customer_village}</td><td className="nowrap"><Link to={`/bills/sale/${r.id}`}>{r.bill_no}</Link></td>
                      <td className="num hide-m">{inr(r.total)}</td><td className="num hide-m">{inr(r.paid)}</td><td className="num red bold">{inr(r.balance)}</td>
                      <td className="num">{r.days}</td><td className="hide-m nowrap">{r.last_reminder ? dmy(r.last_reminder) : '—'}</td>
                      <td className="nowrap">
                        {r.promise_date && r.promise_date >= today ? <Badge tone="blue">Promise {dmy(r.promise_date)}</Badge> :
                          r.last_reminder?.slice(0, 10) === today ? <Badge tone="green">Sent ✓</Badge> :
                            r.rule_today === 'owner_30' ? <button className="btn sm" onClick={() => setSendRow(r)}>📞 Call karein</button> :
                              <button className={'btn sm ' + (r.rule_today ? 'primary' : '')} onClick={() => setSendRow(r)}>Send{r.rule_today ? ' (aaj)' : ''}</button>}
                      </td>
                    </tr>
                  ))}
                  {!d.rows.length && <tr><td colSpan={9} className="empty">Koi baki nahi 🎉</td></tr>}
                </tbody>
              </table></div>
              <TableFoot {...pg.foot} />
            </div>
            <div className="grid g2 mt" style={{ alignItems: 'start' }}>
              <div className="card">
                <div className="card-h"><h3>Auto reminder rules</h3></div>
                {RULES.map(([k, l]) => (
                  <div className="due-item" key={k}><span>⚙</span><div className="nm">{l}</div>
                    <button className={'btn sm ' + (d.rules[k] ? 'primary' : '')} style={{ marginLeft: 'auto' }} disabled={user.role !== 'admin'} onClick={() => toggleRule(k)}>{d.rules[k] ? 'Auto' : 'Off'}</button></div>
                ))}
                <div className="small muted mt">{d.auto_api ? '✓ WhatsApp API connected — reminders roz cron se apne aap jaate hain.' : 'Jin bills par aaj reminder banta hai unpar "Send (aaj)" dikhega — ek tap me WhatsApp khulta hai. Poori tarah automatic ke liye Settings me WhatsApp Business API jodein.'}</div>
              </div>
              <div className="card">
                <div className="card-h"><h3>Supplier dues</h3></div>
                <div className="tbl-wrap"><table className="tbl">
                  <thead><tr><th>Supplier</th><th>Bill</th><th className="num">Balance</th><th>Pay by</th></tr></thead>
                  <tbody>{sp.rows.map((p) => <tr key={p.id}><td>{p.supplier_name}</td><td><Link to={`/bills/purchase/${p.id}`}>{p.supplier_bill_no || '#' + p.id}</Link></td><td className="num red">{inr(p.balance)}</td><td className={p.due_date < today ? 'red' : ''}>{dmy(p.due_date)}</td></tr>)}
                    {!d.suppliers.length && <tr><td colSpan={4} className="empty">Supplier ka koi baki nahi</td></tr>}</tbody>
                </table></div>
                <TableFoot {...sp.foot} />
              </div>
            </div>
          </>
        )}
      </div>
      {sendRow && <SendModal row={sendRow} onClose={() => setSendRow(null)} onSent={(keep) => { if (!keep) setSendRow(null); reload() }} />}
      {bulk && <BulkModal list={bulk} onClose={() => setBulk(null)} onDone={reload} />}
    </>
  )
}
