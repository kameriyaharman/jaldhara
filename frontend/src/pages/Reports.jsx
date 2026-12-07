import { useState } from 'react'
import { downloadUrl, get, qs } from '../lib/api'
import { inr, num } from '../lib/format'
import { ErrorBox, Loading, Stat, useLoad } from '../components/ui'
import { TopBar } from '../components/Layout'
import { BarChart } from './Dashboard'

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const fyStart = () => { const d = new Date(); const y = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1; return `${y}-04-01` }

export default function Reports() {
  const [r, setR] = useState({ from: fyStart(), to: new Date().toISOString().slice(0, 10) })
  const { data: d, error, loading } = useLoad(() => get('/reports' + qs(r)), [r.from, r.to])
  const totals = d ? d.monthly.reduce((a, m) => ({ s: a.s + Number(m.sales), p: a.p + Number(m.purchase), c: a.c + Number(m.collected) }), { s: 0, p: 0, c: 0 }) : null
  return (
    <>
      <TopBar title="Reports" sub="Sales, purchase, GST, dues, drilling">
        <a className="btn hide-m" href={downloadUrl('/reports/export', { kind: 'sales', ...r })}>⬇ Sales Excel</a>
        <a className="btn hide-m" href={downloadUrl('/reports/export', { kind: 'purchases', ...r })}>⬇ Purchase Excel</a>
      </TopBar>
      <div className="content">
        <div className="filters">
          <label className="row small">From <input className="input" type="date" value={r.from} onChange={(e) => setR({ ...r, from: e.target.value })} /></label>
          <label className="row small">To <input className="input" type="date" value={r.to} onChange={(e) => setR({ ...r, to: e.target.value })} /></label>
        </div>
        <ErrorBox error={error} />
        {loading && !d ? <Loading /> : d && (
          <>
            <div className="stats s4">
              <Stat icon="🧾" label="Sales" value={inr(totals.s)} />
              <Stat icon="🛒" label="Purchase" value={inr(totals.p)} tone="#f1ebfb" />
              <Stat icon="✅" label="Collected" value={inr(totals.c)} tone="#e7f5ea" />
              <Stat icon="🛠" label="Borewells" value={d.drilling.borewells} foot={`${num(d.drilling.feet)} ft · avg ${Math.round(d.drilling.avg_depth)} ft`} />
            </div>
            <div className="grid g2 mt" style={{ alignItems: 'start' }}>
              <div className="card">
                <div className="card-h"><h3>Month-wise</h3></div>
                <BarChart data={d.monthly.slice(-12).map((m) => ({ month: MON[Number(m.m.slice(5)) - 1], sales: m.sales, purchase: m.purchase }))} />
                <div className="tbl-wrap mt"><table className="tbl">
                  <thead><tr><th>Month</th><th className="num">Sales</th><th className="num">Purchase</th><th className="num">Collected</th></tr></thead>
                  <tbody>{d.monthly.map((m) => <tr key={m.m}><td>{MON[Number(m.m.slice(5)) - 1]} {m.m.slice(0, 4)}</td><td className="num">{inr(m.sales)}</td><td className="num">{inr(m.purchase)}</td><td className="num">{inr(m.collected)}</td></tr>)}</tbody>
                </table></div>
              </div>
              <div className="grid">
                <div className="card">
                  <div className="card-h"><h3>GST summary</h3></div>
                  <div className="kv">
                    <span>Output (sales) taxable</span><span>{inr(d.gst.output.taxable)}</span>
                    <span>Output GST</span><span className="bold">{inr(d.gst.output.gst, { dec: true })}</span>
                    <span>Input (purchase) taxable</span><span>{inr(d.gst.input.taxable)}</span>
                    <span>Input GST (ITC)</span><span className="bold">{inr(d.gst.input.gst, { dec: true })}</span>
                    <span>Net GST payable</span><span className="bold red">{inr(d.gst.output.gst - d.gst.input.gst, { dec: true })}</span>
                    <span>Non-GST sales</span><span>{inr(d.gst.nongst_sales)}</span>
                  </div>
                  {d.gst.by_rate.length > 0 && <div className="tbl-wrap mt"><table className="tbl">
                    <thead><tr><th>HSN/SAC</th><th className="num">Rate</th><th className="num">Taxable</th><th className="num">GST</th></tr></thead>
                    <tbody>{d.gst.by_rate.map((g, i) => <tr key={i}><td>{g.hsn || '—'}</td><td className="num">{Number(g.gst_rate)}%</td><td className="num">{inr(g.taxable)}</td><td className="num">{inr(g.gst, { dec: true })}</td></tr>)}</tbody>
                  </table></div>}
                </div>
                <div className="card">
                  <div className="card-h"><h3>Dues ageing</h3></div>
                  <div className="kv">
                    <span>0–30 days</span><span>{inr(d.aging.d0_30)}</span><span>31–60 days</span><span>{inr(d.aging.d31_60)}</span>
                    <span>61–90 days</span><span>{inr(d.aging.d61_90)}</span><span>90+ days</span><span className="red bold">{inr(d.aging.d90)}</span>
                  </div>
                  <div className="small muted mt">Payment modes: {d.payment_modes.map((p) => `${p.mode} ${inr(p.amount)}`).join(' · ') || '—'}</div>
                </div>
              </div>
            </div>
            <div className="grid g2 mt" style={{ alignItems: 'start' }}>
              <div className="card"><div className="card-h"><h3>Top items / work</h3></div>
                <div className="tbl-wrap"><table className="tbl"><thead><tr><th>Item</th><th className="num">Qty</th><th className="num">Amount</th></tr></thead>
                  <tbody>{d.top_items.map((t) => <tr key={t.description}><td>{t.description}</td><td className="num">{num(t.qty)} {t.unit}</td><td className="num">{inr(t.amount)}</td></tr>)}</tbody></table></div></div>
              <div className="card"><div className="card-h"><h3>Village-wise</h3></div>
                <div className="tbl-wrap"><table className="tbl"><thead><tr><th>Village</th><th className="num">Customers</th><th className="num">Borewells</th><th className="num">Feet</th></tr></thead>
                  <tbody>{d.villages.map((v) => <tr key={v.village}><td>{v.village}</td><td className="num">{v.customers}</td><td className="num">{v.borewells}</td><td className="num">{num(v.feet)}</td></tr>)}</tbody></table></div></div>
            </div>
          </>
        )}
      </div>
    </>
  )
}
