import { useState } from 'react'
import { Link } from 'react-router-dom'
import { del, get, post, put, qs } from '../lib/api'
import { inr, num } from '../lib/format'
import { Badge, ErrorBox, Input, Modal, Select, TableFoot, useDebounced, useLoad, usePaged, useToast } from '../components/ui'
import { TopBar } from '../components/Layout'

function ItemForm({ item, onClose, onSaved }) {
  const [f, setF] = useState(item?.id ? item : { unit: 'pc', gst_rate: 18, is_service: 0, stock: 0, min_stock: 0 })
  const [err, setErr] = useState('')
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }))
  const save = async () => {
    try { if (item?.id) await put('/items/' + item.id, f); else await post('/items', f); onSaved() } catch (e) { setErr(e.message) }
  }
  return (
    <Modal title={item?.id ? 'Item badlein' : 'Naya item'} onClose={onClose} footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" onClick={save}>Save</button></>}>
      <div className="grid g3">
        <div style={{ gridColumn: 'span 2' }}><Input label="Name" value={f.name} onChange={set('name')} autoFocus /></div>
        <Select label="Type" value={String(f.is_service)} onChange={(v) => set('is_service')(Number(v))} options={[{ value: '0', label: 'Saman (stock)' }, { value: '1', label: 'Service / kaam' }]} placeholder="" />
        <Input label="Unit" value={f.unit} onChange={set('unit')} placeholder="pc / m / ft / set" />
        <Input label="HSN / SAC" value={f.hsn} onChange={set('hsn')} />
        <Select label="GST %" value={String(Number(f.gst_rate))} onChange={set('gst_rate')} options={['0', '5', '12', '18', '28']} placeholder="" />
        <Input label="Buy rate" type="number" value={f.buy_rate} onChange={set('buy_rate')} />
        <Input label="Sell rate" type="number" value={f.sell_rate} onChange={set('sell_rate')} />
        {!item?.id && !Number(f.is_service) && <Input label="Opening stock" type="number" value={f.stock} onChange={set('stock')} />}
        {!Number(f.is_service) && <Input label="Min stock (alert)" type="number" value={f.min_stock} onChange={set('min_stock')} />}
      </div>
      <div className="mt"><ErrorBox error={err} /></div>
    </Modal>
  )
}

export default function Stock() {
  const toast = useToast()
  const [search, setSearch] = useState('')
  const [low, setLow] = useState(false)
  const [edit, setEdit] = useState(null)
  const ds = useDebounced(search)
  const { data: d, error, reload } = useLoad(() => get('/items' + qs({ search: ds, low: low ? 1 : '' })), [ds, low])
  const pg = usePaged(d?.rows || [], 25)
  const adjust = async (i) => {
    const v = window.prompt(`${i.name}: kitna jodna / ghatana hai? (ghatane ke liye minus, jaise -2)`)
    if (!v || isNaN(Number(v))) return
    try { await post(`/items/${i.id}/adjust`, { qty: Number(v) }); toast('Stock update ho gaya'); reload() } catch (e) { toast(e.message, 'err') }
  }
  const remove = async (i) => { if (window.confirm(`${i.name} hatayein?`)) { await del('/items/' + i.id); reload() } }
  return (
    <>
      <TopBar title="Stock" sub={d ? `${d.rows.length} items · stock value ${inr(d.value)}${d.low ? ` · ⚠ ${d.low} low` : ''}` : ''}>
        <Link className="btn hide-m" to="/purchases/new">🛒 Purchase entry</Link>
        <button className="btn primary" onClick={() => setEdit({})}>＋ Item</button>
      </TopBar>
      <div className="content">
        <div className="filters">
          <div className="search"><input className="input" placeholder="Item search" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
          <label className="row"><input type="checkbox" checked={low} onChange={(e) => setLow(e.target.checked)} /> Sirf low stock</label>
        </div>
        <ErrorBox error={error} />
        <div className="card">
          <div className="tbl-wrap"><table className="tbl">
            <thead><tr><th>Item</th><th className="num">Stock</th><th className="num">Min</th><th className="num">Buy rate</th><th className="num">Sell rate</th><th className="hide-m">HSN</th><th className="hide-m">GST</th><th></th></tr></thead>
            <tbody>
              {pg.rows.map((i) => (
                <tr key={i.id}>
                  <td className="bold">{i.name} {Number(i.is_service) ? <Badge tone="blue">Service</Badge> : null}</td>
                  <td className={'num ' + (Number(i.low) ? 'red bold' : '')}>{Number(i.is_service) ? '—' : `${num(i.stock)} ${i.unit}`} {Number(i.low) ? '⚠' : ''}</td>
                  <td className="num">{Number(i.is_service) ? '—' : num(i.min_stock)}</td>
                  <td className="num">{inr(i.buy_rate)}</td><td className="num">{inr(i.sell_rate)}</td>
                  <td className="hide-m">{i.hsn}</td><td className="hide-m">{Number(i.gst_rate)}%</td>
                  <td className="nowrap"><button className="btn sm" onClick={() => setEdit(i)}>✎</button> {!Number(i.is_service) && <button className="btn sm" onClick={() => adjust(i)}>± Stock</button>} <button className="btn sm danger" onClick={() => remove(i)}>✕</button></td>
                </tr>
              ))}
              {d && !d.rows.length && <tr><td colSpan={8} className="empty">Koi item nahi</td></tr>}
            </tbody>
          </table></div>
          <TableFoot {...pg.foot} />
        </div>
      </div>
      {edit && <ItemForm item={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload() }} />}
    </>
  )
}
