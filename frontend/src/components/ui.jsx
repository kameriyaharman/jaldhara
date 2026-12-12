import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { get } from '../lib/api'

// ---------- Toast ----------
const ToastCtx = createContext(() => {})
export const useToast = () => useContext(ToastCtx)
export function ToastProvider({ children }) {
  const [t, setT] = useState(null)
  const timer = useRef()
  const show = useCallback((msg, kind = 'ok') => {
    setT({ msg, kind }); clearTimeout(timer.current)
    timer.current = setTimeout(() => setT(null), 3200)
  }, [])
  return (
    <ToastCtx.Provider value={show}>
      {children}
      {t && <div className={'toast ' + (t.kind === 'err' ? 'err' : '')}>{t.msg}</div>}
    </ToastCtx.Provider>
  )
}

// ---------- Settings (masters etc.) ----------
const SettingsCtx = createContext({ settings: null, reload: () => {} })
export const useSettings = () => useContext(SettingsCtx)
export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(null)
  const reload = useCallback(() => get('/settings').then(setSettings).catch(() => {}), [])
  useEffect(() => { reload() }, [reload])
  return <SettingsCtx.Provider value={{ settings, reload }}>{children}</SettingsCtx.Provider>
}
export const useMasters = () => useSettings().settings?.masters || {}

// ---------- Data loading ----------
export function useLoad(fn, deps = []) {
  const [state, setState] = useState({ data: null, loading: true, error: null })
  const [n, setN] = useState(0)
  useEffect(() => {
    let live = true
    setState((s) => ({ ...s, loading: true }))
    Promise.resolve(fn()).then(
      (data) => live && setState({ data, loading: false, error: null }),
      (e) => live && setState({ data: null, loading: false, error: e.message }),
    )
    return () => { live = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, n])
  return { ...state, reload: () => setN((x) => x + 1) }
}

// ---------- Brand ----------
export function Brand({ compact }) {
  return (
    <div className="brand">
      <div className="brand-logo">जलधारा</div>
      <div className="brand-latin">J A L D H A R A</div>
      {!compact && <div className="brand-sub">बोरवेल्स & पम्प<small>BOREWELLS & PUMP · अं. चौकी</small></div>}
    </div>
  )
}

// ---------- Modal ----------
export function Modal({ title, onClose, children, footer, wide, extra }) {
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose?.()
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className={'modal' + (wide ? ' wide' : '')}>
        <div className="modal-h"><h3>{title}</h3>{extra}<button className="x" onClick={onClose} aria-label="Close">✕</button></div>
        <div className="modal-b">{children}</div>
        {footer && <div className="modal-f">{footer}</div>}
      </div>
    </div>
  )
}

// ---------- Form fields ----------
export function Field({ label, children, auto, className = '' }) {
  return <label className={'field ' + className}><span>{label}{auto && <em className="auto">⚡ auto</em>}</span>{children}</label>
}
export function Input({ label, value, onChange, type = 'text', auto, className, ...rest }) {
  const el = <input className="input" type={type} value={value ?? ''} onChange={(e) => onChange(e.target.value)} {...rest} />
  return label ? <Field label={label} auto={auto} className={className}>{el}</Field> : el
}
export function Text({ label, value, onChange, ...rest }) {
  const el = <textarea className="input" value={value ?? ''} onChange={(e) => onChange(e.target.value)} {...rest} />
  return label ? <Field label={label}>{el}</Field> : el
}
export function Select({ label, value, onChange, options = [], placeholder = '— chunein —', className, allowNew, ...rest }) {
  const opts = options.map((o) => (typeof o === 'object' ? o : { value: o, label: o }))
  const known = value === '' || value == null || opts.some((o) => String(o.value) === String(value))
  const el = (
    <select className="input" value={value ?? ''} onChange={(e) => {
      if (e.target.value === '__new') { const v = window.prompt('Naya naam likhein'); if (v) onChange(v.trim()); return }
      onChange(e.target.value)
    }} {...rest}>
      <option value="">{placeholder}</option>
      {!known && <option value={value}>{value}</option>}
      {opts.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      {allowNew && <option value="__new">+ naya jodein…</option>}
    </select>
  )
  return label ? <Field label={label} className={className}>{el}</Field> : el
}
export function Chips({ options = [], value, onChange, multi }) {
  const isOn = (o) => (multi ? (value || []).includes(o) : value === o)
  const click = (o) => {
    if (!multi) return onChange(value === o ? '' : o)
    const cur = value || []
    onChange(cur.includes(o) ? cur.filter((x) => x !== o) : [...cur, o])
  }
  return <div className="chips">{options.map((o) => <button type="button" key={o} className={'chip' + (isOn(o) ? ' on' : '')} onClick={() => click(o)}>{o}</button>)}</div>
}

export function Badge({ children, tone = 'grey' }) { return <span className={'badge b-' + tone}>{children}</span> }
export const statusTone = (s) => ({ 'Test pending': 'amber', 'Certificate done': 'green', Billed: 'blue', 'Payment due': 'red', Draft: 'grey', Paid: 'green', Estimate: 'blue' }[s] || 'grey')

export function Stat({ icon, label, value, foot, tone }) {
  return (
    <div className="card stat">
      <div className="ico" style={tone ? { background: tone } : null}>{icon}</div>
      <div style={{ minWidth: 0 }}><div className="lbl">{label}</div><div className="val">{value}</div>{foot && <div className="foot">{foot}</div>}</div>
    </div>
  )
}

// ---------- Table footer with pagination ----------
export function TableFoot({ page, per, total, onPage, onPer }) {
  const pages = Math.max(1, Math.ceil(total / per))
  const from = total ? (page - 1) * per + 1 : 0
  const to = Math.min(total, page * per)
  const nums = []
  for (let i = Math.max(1, page - 2); i <= Math.min(pages, page + 2); i++) nums.push(i)
  return (
    <div className="tbl-foot">
      <span>Showing {from}–{to} of {total.toLocaleString('en-IN')} entries · 🔒 first 1 column frozen</span>
      <div className="pager">
        {onPer && <select className="input sm" style={{ width: 'auto', marginRight: 8 }} value={per} onChange={(e) => onPer(Number(e.target.value))}>
          {[10, 25, 50, 100].map((n) => <option key={n} value={n}>{n} rows</option>)}
        </select>}
        <button disabled={page <= 1} onClick={() => onPage(page - 1)}>‹</button>
        {nums[0] > 1 && <><button onClick={() => onPage(1)}>1</button>{nums[0] > 2 && <span>…</span>}</>}
        {nums.map((n) => <button key={n} className={n === page ? 'on' : ''} onClick={() => onPage(n)}>{n}</button>)}
        {nums[nums.length - 1] < pages && <>{nums[nums.length - 1] < pages - 1 && <span>…</span>}<button onClick={() => onPage(pages)}>{pages}</button></>}
        <button disabled={page >= pages} onClick={() => onPage(page + 1)}>›</button>
      </div>
    </div>
  )
}

/** Simple client-side paging for already-loaded arrays. */
export function usePaged(list, initialPer = 10) {
  const [page, setPage] = useState(1)
  const [per, setPer] = useState(initialPer)
  const total = list?.length || 0
  useEffect(() => { if ((page - 1) * per >= total && page > 1) setPage(1) }, [total, per, page])
  return { rows: (list || []).slice((page - 1) * per, page * per), foot: { page, per, total, onPage: setPage, onPer: (n) => { setPer(n); setPage(1) } } }
}

export function Loading() { return <div className="empty">Load ho raha hai…</div> }
export function ErrorBox({ error }) { return error ? <div className="err">{error}</div> : null }

export function useDebounced(value, ms = 300) {
  const [v, setV] = useState(value)
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t) }, [value, ms])
  return v
}

/** Open WhatsApp / SMS link in a new tab (works on phone: opens the app). */
export function openLink(url) {
  // Inside the Android app the page itself navigates; the app opens WhatsApp / SMS in their own apps.
  if (window.JaldharaApp) window.location.href = url
  else window.open(url, '_blank', 'noopener')
}
