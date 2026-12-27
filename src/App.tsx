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

export default function App() {
  const { role, setRole, resetData } = useStore()
  const [toast, setToast] = useState<string | null>(null)

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 2600)
    return () => clearTimeout(t)
  }, [toast])

  const nav: Array<{ section: string; items: Array<{ to: string; label: string; icon: string }> }> = [
    {
      section: 'Overview',
      items: [{ to: '/', label: 'Dashboard', icon: '◧' }],
    },
    {
      section: 'Selling',
      items: [
        { to: '/orders', label: 'Sales & Invoices', icon: '▤' },
        { to: '/outstanding', label: 'Outstanding', icon: '◔' },
        { to: '/reconcile', label: 'Reconcile', icon: '⇄' },
      ],
    },
    {
      section: 'Manage',
      items: [
        { to: '/costing', label: 'Costing & Pricing', icon: '%' },
        { to: '/team', label: 'Team', icon: '◉' },
      ],
    },
  ]

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">N</div>
          <div>
            <div className="brand-name">Nusalaris</div>
            <div className="brand-sub">Kedai Makan Sihat</div>
          </div>
        </div>
        {nav.map((group) => (
          <div key={group.section}>
            <div className="nav-section">{group.section}</div>
            {group.items.map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                end={n.to === '/'}
                className={({ isActive }) => 'nav-link' + (isActive ? ' active' : '')}
              >
                <span className="nav-emoji">{n.icon}</span> {n.label}
              </NavLink>
            ))}
          </div>
        ))}
        <div className="role-box">
          <div className="role-label">Viewing as</div>
          <div className="role-switch">
            <button className={'role-btn' + (role === 'owner' ? ' on' : '')} onClick={() => setRole('owner')}>Owner</button>
            <button className={'role-btn' + (role === 'staff' ? ' on' : '')} onClick={() => setRole('staff')}>Staff</button>
          </div>
          {role === 'staff' && (
            <div style={{ marginTop: 8, fontSize: 11, color: '#9c9184', lineHeight: 1.4 }}>
              Key-in & view figures only
            </div>
          )}
          {role === 'owner' && (
            <button className="reset-link" onClick={() => { resetData(); setToast('Sample data reset') }}>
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
      <h2 className="page-title">Page not found</h2>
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
      <div className="page-actions">{children}</div>
    </div>
  )
}
