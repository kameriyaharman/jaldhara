import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { get, qs } from '../lib/api'
import { dmy } from '../lib/format'
import { Badge, ErrorBox, TableFoot, useDebounced, useLoad } from '../components/ui'
import { TopBar } from '../components/Layout'

export default function Certificates() {
  const nav = useNavigate()
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [per, setPer] = useState(10)
  const ds = useDebounced(search)
  useEffect(() => setPage(1), [ds])
  const { data: d, error } = useLoad(() => get('/certificates' + qs({ search: ds, page, per })), [ds, page, per])
  return (
    <>
      <TopBar title="Water capacity certificate" sub={d ? `${d.issued} issued · ${d.pending.length} pending test` : ''}>
        <Link className="btn primary" to="/certificates/new">＋ New certificate</Link>
      </TopBar>
      <div className="content">
        <ErrorBox error={error} />
        {d?.pending.length > 0 && (
          <div className="card mb">
            <div className="card-h"><h3>⏳ Yield test pending</h3><span className="muted small">Borewell ho gaya, certificate baki</span></div>
            <div className="tbl-wrap"><table className="tbl">
              <thead><tr><th>Job</th><th>Date</th><th>Customer</th><th>Village</th><th>Depth</th><th></th></tr></thead>
              <tbody>{d.pending.map((p) => (
                <tr key={p.sale_id}><td className="bold">{p.job_no}</td><td>{dmy(p.sale_date)}</td><td>{p.name}</td><td>{p.village}</td><td>{p.depth_ft} ft · {p.size}</td>
                  <td><Link className="btn sm primary" to={`/certificates/new?sale_id=${p.sale_id}`}>Make certificate</Link></td></tr>
              ))}</tbody>
            </table></div>
          </div>
        )}
        <div className="card">
          <div className="card-h"><h3>Certificate register</h3><div className="spacer" />
            <div className="search" style={{ width: 260 }}><input className="input" placeholder="क्र., नाम, गाँव, mobile" value={search} onChange={(e) => setSearch(e.target.value)} /></div></div>
          <div className="tbl-wrap"><table className="tbl">
            <thead><tr><th>क्र.</th><th>दिनांक</th><th>ग्राहक</th><th>गाँव</th><th>गहराई</th><th>भेजा</th></tr></thead>
            <tbody>
              {d?.rows.map((c) => (
                <tr key={c.id} className="click" onClick={() => nav('/certificates/' + c.id)}>
                  <td className="bold">{c.cert_no}</td><td className="nowrap">{dmy(c.cert_date)}</td><td className="hi">{c.c_name}</td><td className="hi">{c.c_village}</td>
                  <td>{c.total_depth ? c.total_depth + ' ft' : '—'}</td>
                  <td>{c.sent_via ? <Badge tone="green">{c.sent_via} ✓</Badge> : <Badge>—</Badge>}</td>
                </tr>
              ))}
              {d && !d.rows.length && <tr><td colSpan={6} className="empty">Abhi koi certificate nahi</td></tr>}
            </tbody>
          </table></div>
          {d && <TableFoot page={page} per={per} total={d.total} onPage={setPage} onPer={(n) => { setPer(n); setPage(1) }} />}
        </div>
      </div>
    </>
  )
}
