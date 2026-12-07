import { Link, useNavigate } from 'react-router-dom'
import { get } from '../lib/api'
import { dmy, greeting, inr, lakh } from '../lib/format'
import { Badge, ErrorBox, Loading, Stat, statusTone, useLoad } from '../components/ui'
import { TopBar, useUser } from '../components/Layout'

export function BarChart({ data }) {
  const max = Math.max(1, ...data.flatMap((d) => [Number(d.sales), Number(d.purchase)]))
  return (
    <>
      <div className="chart">
        {data.map((d) => (
          <div className="col" key={d.month}>
            <div className="bars">
              <div className="bar" style={{ height: (Number(d.sales) / max) * 100 + '%' }} title={'Sales ' + inr(d.sales)} />
              <div className="bar p" style={{ height: (Number(d.purchase) / max) * 100 + '%' }} title={'Purchase ' + inr(d.purchase)} />
            </div>
          </div>
        ))}
      </div>
      <div className="chart" style={{ height: 'auto', border: 0, paddingTop: 0 }}>
        {data.map((d) => <div className="col" key={d.month}><div className="m">{d.month}</div></div>)}
      </div>
      <div className="legend"><span><i />Sales</span><span><i className="p" />Purchase</span></div>
    </>
  )
}

export default function Dashboard() {
  const { user } = useUser()
  const nav = useNavigate()
  const { data: d, error, loading } = useLoad(() => get('/dashboard?jobs=8'))
  const mon = new Date().toLocaleString('en-IN', { month: 'short' }).toUpperCase()
  return (
    <>
      <TopBar title={`Namaste, ${user?.name || ''}`} sub={greeting()} />
      <div className="content">
        <ErrorBox error={error} />
        {loading && !d ? <Loading /> : d && (
          <>
            <div className="stats">
              <Stat icon="🛠" label="Borewells this month" value={d.borewells_month} foot={`Total ${d.feet_month.toLocaleString('en-IN')} ft drilled`} />
              <Stat icon="💧" label="Certificates issued" value={d.certs_month} foot={`${d.pending_tests} pending test`} />
              <Stat icon="🧾" label={`Sales (${mon})`} value={inr(d.sales_month)} foot={`${d.sales_bills} bills`} />
              <Stat icon="🛒" label={`Purchase (${mon})`} value={inr(d.purchase_month)} foot={`${d.purchase_bills} supplier bills`} tone="#f1ebfb" />
              <Stat icon="⏳" label="To collect" value={inr(d.to_collect)} foot={`${d.due_customers} customers`} tone="#fff4e0" />
              <Stat icon="🎁" label="Offers sent" value={d.offers_sent} foot={`${d.offer_enquiries} enquiries back`} tone="#fde8ea" />
            </div>

            <div className="show-m mt">
              <div className="grid g2 keep2" style={{ gridTemplateColumns: '1fr 1fr' }}>
                <Link className="btn primary" to="/sales/new">➕ New sales entry</Link>
                <Link className="btn" to="/certificates/new">📜 Yield test</Link>
              </div>
            </div>

            <div className="dash-mid">
              <div className="card">
                <div className="card-h"><h3>Sales vs purchase — last 6 months</h3><div className="spacer" /><span className="bold">{lakh(d.sales_month)} this month</span></div>
                <BarChart data={d.chart} />
              </div>
              <div className="card">
                <div className="card-h"><h3>Payment due (top)</h3><div className="spacer" /><Link to="/reminders" className="bold">{d.due_customers} customers</Link></div>
                {d.due.length === 0 && <div className="empty">Koi baki nahi 🎉</div>}
                {d.due.map((r) => (
                  <div className="due-item" key={r.id}>
                    <span>🔔</span>
                    <div><div className="nm">{r.customer_name}{r.customer_village ? ' — ' + r.customer_village : ''}</div><div className="small muted">{r.work?.slice(0, 40)} · {r.days} days</div></div>
                    <div className="amt">{inr(r.balance)}</div>
                  </div>
                ))}
                {d.low_stock > 0 && <Link to="/stock" className="badge b-amber" style={{ marginTop: 8 }}>⚠ {d.low_stock} item low stock</Link>}
              </div>
            </div>

            <div className="card mt">
              <div className="card-h"><h3>Latest jobs</h3><div className="spacer" /><Link to="/bills">All bills →</Link></div>
              <div className="tbl-wrap">
                <table className="tbl">
                  <thead><tr><th>Job</th><th>Date</th><th>Customer</th><th>Village</th><th>Work</th><th>Depth</th><th>Water</th><th>Status</th></tr></thead>
                  <tbody>
                    {d.jobs.map((j) => (
                      <tr key={j.id} className="click" onClick={() => nav(j.job_status === 'Test pending' ? `/certificates/new?sale_id=${j.id}` : `/bills/sale/${j.id}`)}>
                        <td className="bold">{j.job_no}</td><td className="nowrap">{dmy(j.sale_date)}</td><td>{j.customer_name}</td><td>{j.village || '—'}</td>
                        <td>{j.work}</td><td className="nowrap">{j.depth_ft ? j.depth_ft + ' ft' : '—'}</td><td>{j.water_flow || '—'}</td>
                        <td><Badge tone={statusTone(j.job_status)}>{j.job_status}</Badge></td>
                      </tr>
                    ))}
                    {d.jobs.length === 0 && <tr><td colSpan={8} className="empty">Abhi koi job nahi. <Link to="/sales/new">Pehli sales entry banayein</Link></td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    </>
  )
}
