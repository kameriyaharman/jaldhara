import { useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { Brand } from './ui'

const NAV = [
  { to: '/', ic: '▦', label: 'Dashboard', end: true },
  { to: '/customers', ic: '👥', label: 'Customer Database' },
  { sec: 'Work' },
  { to: '/certificates', ic: '📜', label: 'Jal Kshamta Pramaan Patra' },
  { to: '/sales/new', ic: '🛠', label: 'Sales Entry' },
  { to: '/purchases/new', ic: '🛒', label: 'Purchase Entry' },
  { to: '/stock', ic: '📦', label: 'Stock' },
  { sec: 'Billing' },
  { to: '/bills', ic: '🧾', label: 'Sales & Purchase Bills' },
  { to: '/reminders', ic: '🔔', label: 'Payment Reminders' },
  { sec: 'Marketing' },
  { to: '/offers', ic: '🎁', label: 'Offer Alerts' },
  { sec: 'System' },
  { to: '/reports', ic: '📊', label: 'Reports' },
  { to: '/settings', ic: '⚙', label: 'Settings' },
]

function SideNav({ onPick }) {
  return (
    <aside className="sidebar">
      <Brand />
      <nav className="nav">
        {NAV.map((n, i) => n.sec ? <div key={i} className="nav-sec">{n.sec}</div> :
          <NavLink key={n.to} to={n.to} end={n.end} onClick={onPick}><span className="ic">{n.ic}</span>{n.label}</NavLink>)}
      </nav>
    </aside>
  )
}

export default function Layout({ user, onLogout, children }) {
  const [menu, setMenu] = useState(false)
  const loc = useLocation()
  return (
    <div className="app">
      <SideNav />
      {menu && <div className="drawer-menu" onClick={() => setMenu(false)}><SideNav onPick={() => setMenu(false)} /></div>}
      <div className="main">
        <div className="mobile-head no-print">
          <button onClick={() => setMenu(true)} aria-label="Menu">☰</button>
          <div className="brand-logo">जलधारा</div>
          <div className="spacer" />
          <button onClick={onLogout} title="Logout" style={{ fontSize: 13 }}>⎋</button>
        </div>
        <UserCtx.Provider value={{ user, onLogout }}>{children}</UserCtx.Provider>
        <nav className="bottom-nav no-print">
          <NavLink to="/" end><span className="ic">🏠</span>Home</NavLink>
          <NavLink to="/customers"><span className="ic">👥</span>Customers</NavLink>
          <NavLink to="/sales/new" className={'plus' + (loc.pathname.startsWith('/sales') ? ' active' : '')}><span className="ic">➕</span>Entry</NavLink>
          <NavLink to="/bills"><span className="ic">🧾</span>Bills</NavLink>
          <NavLink to="/reminders"><span className="ic">🔔</span>Dues</NavLink>
        </nav>
      </div>
    </div>
  )
}

import { createContext, useContext } from 'react'
const UserCtx = createContext({})
export const useUser = () => useContext(UserCtx)

/** Page title bar used by every screen. */
export function TopBar({ title, sub, children }) {
  const { user, onLogout } = useUser()
  return (
    <div className="topbar no-print">
      <div><h1>{title}</h1>{sub && <div className="sub">{sub}</div>}</div>
      <div className="spacer" />
      {children}
      <NavLink to="/reminders" className="bell hide-m" title="Payment reminders">🔔</NavLink>
      {user && <button className="user-chip" onClick={() => window.confirm('Logout karein?') && onLogout()}>{user.name} · {user.role.toUpperCase()}</button>}
    </div>
  )
}
