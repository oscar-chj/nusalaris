import { useState, useEffect, type ReactNode } from 'react'
import { Routes, Route, NavLink } from 'react-router-dom'
import { useStore } from './lib/store'
import Dashboard from './pages/Dashboard'
import Orders from './pages/Orders'
import Outstanding from './pages/Outstanding'
import Reconcile from './pages/Reconcile'
import Costing from './pages/Costing'
import Team from './pages/Team'

export function Toast({ msg }: { msg: string | null }) {
  if (!msg) return null
  return <div className="toast">{msg}</div>
}

export const ToastCtx = { use: () => useState<string | null>(null), effect: null }

export default function App() {
  const { role, setRole, resetData } = useStore()
  const [toast, setToast] = useState<string | null>(null)

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 2600)
    return () => clearTimeout(t)
  }, [toast])

  const nav = [
    { to: '/', label: 'Dashboard', icon: '📊' },
    { to: '/orders', label: 'Sales & Invoices', icon: '🧾' },
    { to: '/outstanding', label: 'Outstanding', icon: '⏳' },
    { to: '/reconcile', label: 'Reconcile', icon: '🏦' },
    { to: '/costing', label: 'Costing & Pricing', icon: '⚖️' },
    { to: '/team', label: 'Team', icon: '👥' },
  ]

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">N</div>
          <div>
            <div className="brand-name">Nusalaris</div>
            <div className="brand-sub">Kedai Makan Sihat · prototype</div>
          </div>
        </div>
        {nav.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.to === '/'} className={({ isActive }) => 'nav-link' + (isActive ? ' active' : '')}>
            <span className="nav-icon">{n.icon}</span> {n.label}
          </NavLink>
        ))}
        <div className="role-box">
          Viewing as
          <div className="role-switch">
            <button className={'role-btn' + (role === 'owner' ? ' on' : '')} onClick={() => setRole('owner')}>Owner</button>
            <button className={'role-btn' + (role === 'staff' ? ' on' : '')} onClick={() => setRole('staff')}>Staff</button>
          </div>
          {role === 'staff' && <div style={{ marginTop: 8, fontSize: '11.5px' }}>Staff: key-in &amp; view figures only</div>}
          {role === 'owner' && (
            <button className="btn ghost small" style={{ marginTop: 10, width: '100%', background: 'transparent', color: '#d9d0c3', borderColor: 'rgba(255,255,255,0.25)' }} onClick={() => { resetData(); setToast('Sample data reset') }}>
              Reset sample data
            </button>
          )}
        </div>
      </aside>
      <main className="main">
        <Routes>
          <Route path="/" element={<Dashboard toast={setToast} />} />
          <Route path="/orders" element={<Orders toast={setToast} />} />
          <Route path="/outstanding" element={<Outstanding toast={setToast} />} />
          <Route path="/reconcile" element={<Reconcile toast={setToast} />} />
          <Route path="/costing" element={<Costing toast={setToast} />} />
          <Route path="/team" element={<Team toast={setToast} />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      <Toast msg={toast} />
    </div>
  )
}

function NotFound() {
  return (
    <div className="card">
      <h2>Page not found</h2>
      <p className="muted">Use the sidebar to navigate.</p>
    </div>
  )
}

export function PageHead({ title, sub, children }: { title: string; sub?: string; children?: ReactNode }) {
  return (
    <div className="page-head">
      <div>
        <h1 className="page-title">{title}</h1>
        {sub && <p className="page-sub">{sub}</p>}
      </div>
      <div>{children}</div>
    </div>
  )
}
