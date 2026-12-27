// FR-6 — Team & permissions (SPEC §4 FR-6, §2 users & permissions)
// Also doubles as the "About / permissions explainer" page.
import { useState } from 'react'
import { PageHead } from '../App'
import { useStore } from '../lib/store'
import type { Role, TeamMember } from '../types'

interface CapRow {
  cap: string
  owner: boolean
  staff: boolean
  note?: string
}

/** SPEC §2: Staff = "key in data and view figures only". */
const CAPS: CapRow[] = [
  { cap: 'View dashboard / analytics', owner: true, staff: true },
  { cap: 'View orders & invoices', owner: true, staff: true },
  { cap: 'Create sale (key-in)', owner: true, staff: true, note: 'staff can key in sales records' },
  { cap: 'Create catering order', owner: true, staff: false },
  { cap: 'Record payment', owner: true, staff: false },
  { cap: 'Mark paid', owner: true, staff: false },
  { cap: 'Send / log reminders', owner: true, staff: false },
  { cap: 'Import statements', owner: true, staff: false },
  { cap: 'Match transactions', owner: true, staff: false },
  { cap: 'Record purchases', owner: true, staff: false },
  { cap: 'Manage team / settings', owner: true, staff: false },
]

const Check = ({ on }: { on: boolean }) =>
  on ? (
    <span style={{ color: 'var(--ok)', fontWeight: 700 }} aria-label="allowed">✓</span>
  ) : (
    <span className="muted" aria-label="not allowed">—</span>
  )

export default function Team({ toast }: { toast: (msg: string) => void }) {
  const { data, role, update } = useStore()
  const isOwner = role === 'owner'

  const [name, setName] = useState('')
  const [newRole, setNewRole] = useState<Role>('staff')

  function addMember() {
    if (!name.trim()) { toast('Please enter a name.'); return }
    const m: TeamMember = { id: `t-${Date.now()}`, name: name.trim(), role: newRole }
    update('team', [...data.team, m])
    setName('')
    setNewRole('staff')
    toast(`${m.name} added to the team.`)
  }

  function removeMember(m: TeamMember) {
    update('team', data.team.filter((t) => t.id !== m.id))
    toast(`${m.name} removed from the team.`)
  }

  return (
    <>
      <PageHead
        title="Team & Permissions"
        sub="Who does what at Kedai Makan Sihat — and who is allowed to do what in Nusalaris."
      >
        {!isOwner && <span className="badge muted">Staff · view only</span>}
      </PageHead>

      {/* ── FR-6.2: roster ── */}
      <div className="card mb">
        <h2 className="section-title">Team roster</h2>
        <table className="tbl">
          <thead>
            <tr>
              <th>Name</th>
              <th>Role</th>
              {isOwner && <th></th>}
            </tr>
          </thead>
          <tbody>
            {data.team.map((m) => (
              <tr key={m.id}>
                <td>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span
                      aria-hidden
                      style={{
                        width: 28, height: 28, borderRadius: 999, flex: 'none',
                        background: 'var(--red-soft)', color: 'var(--red)',
                        display: 'grid', placeItems: 'center',
                        fontSize: 12.5, fontWeight: 700,
                      }}
                    >
                      {m.name.trim().charAt(0).toUpperCase()}
                    </span>
                    <strong>{m.name}</strong>
                  </div>
                </td>
                <td>
                  <span className={`badge ${m.role === 'owner' ? 'info' : 'muted'}`}>{m.role}</span>
                </td>
                {isOwner && (
                  <td>
                    <button className="btn ghost small" onClick={() => removeMember(m)}>Remove</button>
                  </td>
                )}
              </tr>
            ))}
            {!data.team.length && (
              <tr>
                <td colSpan={isOwner ? 3 : 2}>
                  <div className="empty">
                    <span className="empty-icon">◉</span>
                    No team members yet.
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
        <p className="muted" style={{ margin: '10px 0 0' }}>
          Staff are the production team — “Production semua orang boleh buat — Madam handles A to Z.”
          Purchasing, recipes, sales, reconciliation and follow-ups all run through the owner today.
        </p>

        {isOwner && (
          <div className="mt" style={{ display: 'flex', gap: 10, alignItems: 'flex-end', flexWrap: 'wrap' }}>
            <label className="field" style={{ maxWidth: 260, marginBottom: 0 }}>
              Name
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Staff C (production)" />
            </label>
            <label className="field" style={{ maxWidth: 160, marginBottom: 0 }}>
              Role
              <select value={newRole} onChange={(e) => setNewRole(e.target.value as Role)}>
                <option value="staff">staff</option>
                <option value="owner">owner</option>
              </select>
            </label>
            <button className="btn" onClick={addMember}>Add team member</button>
          </div>
        )}
      </div>

      {/* ── Permission matrix ── */}
      <div className="card mb">
        <h2 className="section-title">Permission matrix</h2>
        <table className="tbl">
          <thead>
            <tr>
              <th>Capability</th>
              <th>Owner (the Owner)</th>
              <th>Staff</th>
            </tr>
          </thead>
          <tbody>
            {CAPS.map((c) => (
              <tr key={c.cap}>
                <td>
                  {c.cap}{' '}
                  {c.note && <span className="tag">{c.note}</span>}
                </td>
                <td><Check on={c.owner} /></td>
                <td><Check on={c.staff} /></td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="muted" style={{ margin: '10px 0 0' }}>
          “For them I prefer for them to just key in and they can see the figures, but on others will
          be me… because I need to control first.” — the Owner
        </p>
        <div className="callout warn mt">
          <span className="co-icon">⚠</span>
          <div className="co-body">
            Honest note for this prototype: the enforcement here is UI gating only (owner-only forms and
            buttons hidden for staff) — there is no real login. The Owner / Staff role switch lives in
            the sidebar so you can demo both views. A real authentication layer is future work.
          </div>
        </div>
      </div>

      {/* ── Community vision / succession ── */}
      <div className="card">
        <h2 className="section-title">More than a business — a community</h2>
        <p>
          Kedai Makan Sihat is a community first. The staff are housewives from the neighbourhood for whom
          production work is flexible income — and the owner’s hope is that one day they run the
          business themselves:
        </p>
        <blockquote style={{
          borderLeft: '3px solid var(--red)', margin: '12px 0', padding: '4px 14px',
          color: 'var(--ink-2)', fontStyle: 'italic',
          fontFamily: 'var(--font-display)', fontSize: 15.5,
        }}>
          “Maybe in 10 years, one of them will be the CEO.”
        </blockquote>
        <p className="muted">
          The owner is of retirement age and openly planning succession — she wants Nusalaris simple enough that
          whoever takes over can see every sale, payment and profit without her. The permission model
          above is the first step: staff learn to key in data and read the figures today, so they can
          own the whole system tomorrow.
        </p>
      </div>
    </>
  )
}
