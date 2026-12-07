// Indian number + date formatting helpers.
export function inr(n, { dec = false } = {}) {
  const v = Number(n || 0)
  const s = Math.abs(v).toLocaleString('en-IN', { maximumFractionDigits: dec ? 2 : 0, minimumFractionDigits: dec ? 2 : 0 })
  return (v < 0 ? '-₹' : '₹') + s
}
export function lakh(n) {
  const v = Number(n || 0)
  if (Math.abs(v) >= 100000) return '₹' + (v / 100000).toFixed(v >= 1000000 ? 1 : 2).replace(/\.0+$/, '') + ' L'
  return inr(v)
}
export const num = (n) => Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
export function dmy(d, style = 'short') {
  if (!d) return '—'
  const [y, m, day] = String(d).slice(0, 10).split('-').map(Number)
  if (!y) return d
  if (style === 'hi') return `${String(day).padStart(2, '0')}-${String(m).padStart(2, '0')}-${y}`
  if (style === 'long') return `${String(day).padStart(2, '0')} ${MON[m - 1]} ${y}`
  const thisYear = new Date().getFullYear()
  return `${String(day).padStart(2, '0')} ${MON[m - 1]}${y !== thisYear ? ' ' + String(y).slice(2) : ''}`
}
export const today = () => {
  const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
  return d.toISOString().slice(0, 10)
}
export const addDays = (iso, n) => { const d = new Date(iso + 'T00:00:00'); d.setDate(d.getDate() + n); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10) }
export function maskMobile(m) {
  const d = String(m || '').replace(/\D/g, '')
  return d.length >= 10 ? `${d.slice(-10, -8)}XXX X${d.slice(-4)}` : m || '—'
}
export const custCode = (id) => 'C-' + (1000 + Number(id))
export const greeting = () => new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' })

/** Convert number to words (Indian system) for invoices. */
export function inWords(n) {
  n = Math.round(Number(n || 0))
  if (n === 0) return 'Zero'
  const a = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen']
  const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety']
  const two = (x) => (x < 20 ? a[x] : b[Math.floor(x / 10)] + (x % 10 ? ' ' + a[x % 10] : ''))
  const three = (x) => (x >= 100 ? a[Math.floor(x / 100)] + ' Hundred' + (x % 100 ? ' ' + two(x % 100) : '') : two(x))
  let out = ''
  const cr = Math.floor(n / 1e7); n %= 1e7
  const lk = Math.floor(n / 1e5); n %= 1e5
  const th = Math.floor(n / 1e3); n %= 1e3
  if (cr) out += three(cr) + ' Crore '
  if (lk) out += two(lk) + ' Lakh '
  if (th) out += two(th) + ' Thousand '
  if (n) out += three(n)
  return out.trim() + ' Rupees Only'
}
