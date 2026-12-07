import { useEffect, useState } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { get, getToken, post, setToken } from './lib/api'
import { ToastProvider, SettingsProvider, Loading } from './components/ui'
import Layout from './components/Layout'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Customers from './pages/Customers'
import Certificates from './pages/Certificates'
import CertificateForm from './pages/CertificateForm'
import CertificateView from './pages/CertificateView'
import SaleEntry from './pages/SaleEntry'
import PurchaseEntry from './pages/PurchaseEntry'
import Stock from './pages/Stock'
import Bills from './pages/Bills'
import BillView from './pages/BillView'
import Reminders from './pages/Reminders'
import Offers from './pages/Offers'
import Reports from './pages/Reports'
import Settings from './pages/Settings'
import { PublicCert, PublicPay } from './pages/Public'

export default function App() {
  const [user, setUser] = useState(undefined)
  useEffect(() => {
    if (!getToken()) { setUser(null); return }
    get('/auth/me').then((r) => setUser(r.user)).catch(() => setUser(null))
    const out = () => setUser(null)
    window.addEventListener('jd-logout', out)
    return () => window.removeEventListener('jd-logout', out)
  }, [])
  const logout = async () => { try { await post('/auth/logout') } catch { /* ignore */ } setToken(''); setUser(null) }

  return (
    <ToastProvider>
      <Routes>
        <Route path="/v/:token" element={<PublicCert />} />
        <Route path="/p/:token" element={<PublicPay />} />
        <Route path="*" element={
          user === undefined ? <Loading /> :
          !user ? <Login onLogin={(u) => setUser(u)} /> :
          <SettingsProvider>
            <Layout user={user} onLogout={logout}>
              <Routes>
                <Route path="/" element={<Dashboard />} />
                <Route path="/customers" element={<Customers />} />
                <Route path="/customers/:id" element={<Customers />} />
                <Route path="/certificates" element={<Certificates />} />
                <Route path="/certificates/new" element={<CertificateForm />} />
                <Route path="/certificates/:id/edit" element={<CertificateForm />} />
                <Route path="/certificates/:id" element={<CertificateView />} />
                <Route path="/sales/new" element={<SaleEntry />} />
                <Route path="/sales/:id/edit" element={<SaleEntry />} />
                <Route path="/purchases/new" element={<PurchaseEntry />} />
                <Route path="/purchases/:id/edit" element={<PurchaseEntry />} />
                <Route path="/stock" element={<Stock />} />
                <Route path="/bills" element={<Bills />} />
                <Route path="/bills/sale/:id" element={<BillView kind="sale" />} />
                <Route path="/bills/purchase/:id" element={<BillView kind="purchase" />} />
                <Route path="/reminders" element={<Reminders />} />
                <Route path="/offers" element={<Offers />} />
                <Route path="/reports" element={<Reports />} />
                <Route path="/settings" element={<Settings user={user} />} />
                <Route path="*" element={<Navigate to="/" />} />
              </Routes>
            </Layout>
          </SettingsProvider>
        } />
      </Routes>
    </ToastProvider>
  )
}
