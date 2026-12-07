import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { downloadUrl, get, qs } from '../lib/api'
import { dmy, inr } from '../lib/format'
import { Badge, ErrorBox, TableFoot, useDebounced, useLoad } from '../components/ui'
import { TopBar } from '../components/Layout'

export function billStatus(b) {
  if (b.status === 'cancelled') return <Badge tone="red">Cancelled</Badge>
  if (b.status === 'draft') return <Badge>Draft</Badge>
  if (b.doc_type === 'estimate') return <Badge tone="blue">Estimate</Badge>
  const bal = Number(b.total) - Number(b.paid)
  if (bal <= 0.5) return <Badge tone="green">Paid</Badge>
  if (b.kind === 'purchase') return <Badge tone="amber">Pay by {dmy(b.due_date)}</Badge>
  return <Badge tone="red">Due {inr(bal)}</Badge>
}

export default function Bills() {
  const nav = useNavigate()
  const [type, setType] = useState('all')
  const [search, setSearch] = useState('')
  const [range, setRange] = useState({ from: '', to: '' })
  const [page, setPage] = useState(1)
  const [per, setPer] = useState(10)
  const ds = useDebounced(search)
  useEffect(() => setPage(1), [ds, type, range.from, range.to])
  const { data: d, error } = useLoad(() => get('/bills' + qs({ type, search: ds, ...range, page, per })), [type, ds, range.from, range.to, page, per])
  const TABS = [['all', 'All'], ['sale', 'Sale'], ['purchase', 'Purchase'], ['estimate', 'Estimates']]
  return (
    <>
      <TopBar title="Bills" sub="All sale & purchase bills">
        <Link className="btn hide-m" to="/sales/new?type=estimate">Estimate</Link>
        <Link className="btn hide-m" to="/purchases/new">🛒 Purchase</Link>
        <Link className="btn primary" to="/sales/new">＋ Sale bill</Link>
      </TopBar>
      <div className="content">
        <div className="filters">
          <div className="chips">{TABS.map(([k, l]) => <button key={k} className={'chip' + (type === k ? ' on' : '')} onClick={() => setType(k)}>{l}</button>)}</div>
          <div className="search"><input className="input" placeholder="Bill no., party" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
          <input className="input" type="date" style={{ width: 'auto' }} value={range.from} onChange={(e) => setRange({ ...range, from: e.target.value })} title="From" />
          <input className="input" type="date" style={{ width: 'auto' }} value={range.to} onChange={(e) => setRange({ ...range, to: e.target.value })} title="To" />
          <a className="btn hide-m" href={downloadUrl('/reports/export', { kind: type === 'purchase' ? 'purchases' : 'sales', from: range.from, to: range.to })}>⬇ Excel</a>
        </div>
        <ErrorBox error={error} />
        <div className="card">
          <div className="card-h"><h3>Bill register</h3></div>
          <div className="tbl-wrap"><table className="tbl">
            <thead><tr><th>Bill</th><th>Date</th><th>Party</th><th>Type</th><th className="num">Amount</th><th>Status</th></tr></thead>
            <tbody>
              {d?.rows.map((b) => (
                <tr key={b.kind + b.id} className="click" onClick={() => nav(`/bills/${b.kind}/${b.id}`)}>
                  <td className="bold nowrap">{b.bill_no || '—'}</td><td className="nowrap">{dmy(b.dt)}</td><td>{b.party}</td>
                  <td className="nowrap">{b.kind === 'purchase' ? 'Purchase' : b.doc_type === 'estimate' ? 'Estimate' : 'Sale'}{b.bill_type === 'NONGST' ? ' (non-GST)' : ''}</td>
                  <td className="num">{inr(b.total)}</td><td>{billStatus(b)}</td>
                </tr>
              ))}
              {d && !d.rows.length && <tr><td colSpan={6} className="empty">Koi bill nahi</td></tr>}
            </tbody>
          </table></div>
          {d && <TableFoot page={page} per={per} total={d.total} onPage={setPage} onPer={(n) => { setPer(n); setPage(1) }} />}
        </div>
      </div>
    </>
  )
}
