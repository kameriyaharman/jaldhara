import { useEffect, useState } from 'react'
import { get } from '../lib/api'
import { inr, num } from '../lib/format'

let itemCache = null
export async function loadItems(force) {
  if (!itemCache || force) itemCache = (await get('/items')).rows
  return itemCache
}

export const blankLine = () => ({ description: '', qty: 1, unit: 'pc', rate: '', gst_rate: 18, hsn: '', item_id: null })

/** Mirror of the server's compute_totals(). */
export function computeTotals(lines, billType) {
  let sub = 0, gst = 0
  for (const l of lines) {
    if (!String(l.description || '').trim()) continue
    const amt = Math.round(Number(l.qty || 0) * Number(l.rate || 0) * 100) / 100
    sub += amt
    if (billType === 'GST') gst += Math.round(amt * Number(l.gst_rate || 0)) / 100
  }
  const raw = sub + gst
  const total = Math.round(raw)
  return { subtotal: sub, gst, round_off: total - raw, total }
}

function ItemCell({ line, onPick, onText, purchase }) {
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState([])
  useEffect(() => { if (open) loadItems().then(setItems) }, [open])
  const q = String(line.description || '').toLowerCase()
  const matches = items.filter((i) => !q || i.name.toLowerCase().includes(q)).slice(0, 12)
  return (
    <div className="rel">
      <input className="input sm" style={{ minWidth: 220 }} value={line.description} placeholder="Item / kaam"
        onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 180)} onChange={(e) => onText(e.target.value)} />
      {open && matches.length > 0 && (
        <div className="suggest">
          {matches.map((i) => (
            <div key={i.id} onMouseDown={() => onPick(i)}>
              <b>{i.name}</b> <span className="muted small">{inr(purchase ? i.buy_rate : i.sell_rate)}/{i.unit}{!Number(i.is_service) ? ` · stock ${num(i.stock)}` : ''}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

/** Editable bill lines table. */
export default function LinesEditor({ lines, setLines, billType, purchase }) {
  const upd = (i, patch) => setLines(lines.map((l, j) => (j === i ? { ...l, ...patch } : l)))
  const pick = (i, it) => upd(i, { item_id: it.id, description: it.name, unit: it.unit, hsn: it.hsn || '', gst_rate: Number(it.gst_rate), rate: Number(purchase ? it.buy_rate : it.sell_rate) || '' })
  return (
    <div className="lines">
      <div className="tbl-wrap">
        <table className="tbl">
          <thead><tr><th>Item / work</th><th>Qty</th><th>Unit</th><th>Rate</th>{billType === 'GST' && <th>GST %</th>}{!purchase && <th className="hide-m">HSN</th>}<th className="num">Amount</th><th></th></tr></thead>
          <tbody>
            {lines.map((l, i) => (
              <tr key={i}>
                <td><ItemCell line={l} purchase={purchase} onPick={(it) => pick(i, it)} onText={(v) => upd(i, { description: v, item_id: null })} /></td>
                <td><input className="input sm" style={{ width: 80 }} type="number" inputMode="decimal" value={l.qty} onChange={(e) => upd(i, { qty: e.target.value })} /></td>
                <td><input className="input sm" style={{ width: 60 }} value={l.unit || ''} onChange={(e) => upd(i, { unit: e.target.value })} /></td>
                <td><input className="input sm" style={{ width: 100 }} type="number" inputMode="decimal" value={l.rate} onChange={(e) => upd(i, { rate: e.target.value })} /></td>
                {billType === 'GST' && <td><select className="input sm" style={{ width: 70 }} value={l.gst_rate} onChange={(e) => upd(i, { gst_rate: e.target.value })}>{[0, 5, 12, 18, 28].map((r) => <option key={r} value={r}>{r}</option>)}</select></td>}
                {!purchase && <td className="hide-m"><input className="input sm" style={{ width: 80 }} value={l.hsn || ''} onChange={(e) => upd(i, { hsn: e.target.value })} /></td>}
                <td className="num bold">{inr(Number(l.qty || 0) * Number(l.rate || 0))}</td>
                <td><button className="btn sm" onClick={() => setLines(lines.length > 1 ? lines.filter((_, j) => j !== i) : [blankLine()])}>✕</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <button className="btn sm mt" onClick={() => setLines([...lines, blankLine()])}>＋ Line jodein</button>
    </div>
  )
}

export function TotalsBox({ t, billType, children }) {
  const half = t.gst / 2
  return (
    <div className="totals">
      <span>Sub-total</span><span className="right">{inr(t.subtotal, { dec: true })}</span>
      {billType === 'GST' && <><span>CGST</span><span className="right">{inr(half, { dec: true })}</span><span>SGST</span><span className="right">{inr(half, { dec: true })}</span></>}
      <span>Round off</span><span className="right">{inr(t.round_off, { dec: true })}</span>
      <span className="big">Total</span><span className="big right">{inr(t.total)}</span>
      {children}
    </div>
  )
}
