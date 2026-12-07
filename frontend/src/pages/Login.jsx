import { useState } from 'react'
import { post, setToken } from '../lib/api'
import { Brand, ErrorBox, Input } from '../components/ui'

export default function Login({ onLogin }) {
  const [u, setU] = useState('')
  const [p, setP] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErr('')
    try { const r = await post('/auth/login', { username: u, password: p }); setToken(r.token); onLogin(r.user) }
    catch (ex) { setErr(ex.message) } finally { setBusy(false) }
  }
  return (
    <div className="login">
      <form className="card" onSubmit={submit}>
        <div style={{ textAlign: 'center', marginBottom: 18 }}><div style={{ display: 'inline-block', textAlign: 'left' }}><Brand /></div></div>
        <div className="grid">
          <Input label="Username" value={u} onChange={setU} autoFocus autoComplete="username" />
          <Input label="Password" type="password" value={p} onChange={setP} autoComplete="current-password" />
          <ErrorBox error={err} />
          <button className="btn primary block" disabled={busy}>{busy ? 'Login…' : 'Login'}</button>
        </div>
      </form>
    </div>
  )
}
