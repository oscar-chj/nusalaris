// ── FR-3 Outstanding payments ──────────────────────────────────────────────
import { useMemo, useState } from 'react'
import { PageHead } from '../App'
import { useStore } from '../lib/store'
import type { Order, Reminder, ReminderChannel } from '../types'
import {
  RM, fmtDate, today, daysBetween,
  orderTotal, orderPaid, orderOutstanding, depositAmount,
  agingBucket, isOverdue,
  whatsappReminderText, emailReminderSubject, emailReminderBody,
} from '../lib/domain'

const TERMS_LABEL: Record<Order['terms'], string> = {
  'deposit-balance': 'Deposit + balance',
  'gov-end': 'Pay at end (gov)',
  'trust-end': 'Trust — pay after',
  immediate: 'Immediate',
}

const AGING_BUCKETS = ['0–30 days', '31–60 days', '61–90 days', '90+ days']

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    // fallback: textarea + select
    try {
      const ta = document.createElement('textarea')
      ta.value = text
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.appendChild(ta)
      ta.focus()
      ta.select()
      const ok = document.execCommand('copy')
      document.body.removeChild(ta)
      return ok
    } catch {
      return false
    }
  }
}

export default function Outstanding({ toast }: { toast: (msg: string) => void }) {
  const { data, role, update, addPayment } = useStore()
  const [remindFor, setRemindFor] = useState<string | null>(null)
  const [expanded, setExpanded] = useState<string | null>(null)

  const cust = (id: string) => data.customers.find((c) => c.id === id)
  const orders = data.orders.filter((o) => orderOutstanding(o) > 0 && o.status !== 'draft')

  const totalOutstanding = orders.reduce((s, o) => s + orderOutstanding(o), 0)
  const depositDue = orders
    .filter((o) => o.terms === 'deposit-balance' && o.status === 'awaiting')
    .reduce((s, o) => s + depositAmount(o), 0)
  const balanceDue = totalOutstanding - depositDue
  const overdue = orders.filter(isOverdue)
  const overdueTotal = overdue.reduce((s, o) => s + orderOutstanding(o), 0)
  const agingCounts = useMemo(() => {
    const m = new Map<string, number>()
    for (const o of orders) {
      const b = agingBucket(o)
      m.set(b, (m.get(b) || 0) + 1)
    }
    return m
  }, [orders])

  const remindersFor = (customerId: string): Reminder[] =>
    data.reminders.filter((r) => {
      const o = data.orders.find((x) => x.id === r.orderId)
      return o?.customerId === customerId
    })

  const markPaid = (o: Order) => {
    addPayment(o.id, { method: 'transfer', amount: orderOutstanding(o), date: today() })
    toast(`${o.docNo} marked paid — ${RM(orderOutstanding(o))} recorded`)
  }

  return (
    <>
      <PageHead
        title="Outstanding payments"
        sub={'Who owes what, since when — the page that answers "is it paid yet?" at a glance.'}
      />

      {/* Summary */}
      <div className="grid cols-4" style={{ marginBottom: 16 }}>
        <div className="card kpi bad">
          <div className="k-label">Total outstanding</div>
          <div className="k-value">{RM(totalOutstanding)}</div>
          <div className="k-note">{orders.length} invoice{orders.length === 1 ? '' : 's'} unpaid</div>
        </div>
        <div className="card kpi">
          <div className="k-label">Deposit vs balance</div>
          <div className="k-value">{RM(depositDue)}</div>
          <div className="k-note">deposits not yet in · {RM(balanceDue)} balance portion</div>
        </div>
        <div className="card kpi warn">
          <div className="k-label">Overdue</div>
          <div className="k-value">{overdue.length}</div>
          <div className="k-note">{RM(overdueTotal)} past due date</div>
        </div>
        <div className="card kpi">
          <div className="k-label">Aging</div>
          {AGING_BUCKETS.map((b) => (
            <div key={b} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, padding: '2px 0' }}>
              <span className="muted">{b}</span>
              <strong style={{ fontVariantNumeric: 'tabular-nums' }}>{agingCounts.get(b) || 0}</strong>
            </div>
          ))}
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, padding: '2px 0' }}>
            <span className="muted">no due date</span>
            <strong style={{ fontVariantNumeric: 'tabular-nums' }}>{agingCounts.get('no due date') || 0}</strong>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="card">
        <h2 className="section-title">Outstanding invoices</h2>
        {orders.length === 0 ? (
          <div className="empty">
            <span className="empty-icon">✓</span>
            Nothing outstanding — semua sudah bayar.
          </div>
        ) : (
          <table className="tbl">
            <thead>
              <tr>
                <th>Doc no</th>
                <th>Customer</th>
                <th>Date</th>
                <th>Due</th>
                <th className="num">Total</th>
                <th className="num">Paid</th>
                <th className="num">Outstanding</th>
                <th>Terms</th>
                {role === 'owner' && <th />}
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => {
                const c = cust(o.customerId)
                const out = orderOutstanding(o)
                const daysOver = o.dueDate ? Math.max(0, daysBetween(o.dueDate, today())) : 0
                return (
                  <FragmentRow
                    key={o.id}
                    o={o}
                    cName={c?.name ?? '—'}
                    cType={c?.type ?? 'normal'}
                    out={out}
                    daysOver={daysOver}
                    role={role}
                    expanded={expanded === o.id}
                    history={c ? remindersFor(c.id) : []}
                    docNoFor={(rid) => data.orders.find((x) => x.id === rid)?.docNo ?? rid}
                    onToggle={() => setExpanded(expanded === o.id ? null : o.id)}
                    onMarkPaid={() => markPaid(o)}
                    onRemind={() => setRemindFor(o.id)}
                  />
                )
              })}
            </tbody>
          </table>
        )}
        {role === 'staff' && (
          <p className="muted" style={{ marginBottom: 0, fontSize: 12 }}>
            Staff view only — marking paid and logging reminders is Madam's call.
          </p>
        )}
      </div>

      {/* Reminder modal */}
      {remindFor && (
        <ReminderModal
          order={orders.find((o) => o.id === remindFor)!}
          customerName={cust(orders.find((o) => o.id === remindFor)!.customerId)?.name ?? ''}
          canLog={role === 'owner'}
          onClose={() => setRemindFor(null)}
          onLog={(channel, note) => {
            update('reminders', [
              ...data.reminders,
              { id: `rem-${Date.now()}`, orderId: remindFor, channel, sentAt: today(), note: note || undefined },
            ])
            toast('Reminder logged — you won\u2019t forget this one')
            setRemindFor(null)
          }}
          toast={toast}
        />
      )}
    </>
  )
}

// ── Row (with expandable follow-up history) ────────────────────────────────

function FragmentRow(props: {
  o: Order
  cName: string
  cType: 'normal' | 'government'
  out: number
  daysOver: number
  role: 'owner' | 'staff'
  expanded: boolean
  history: Reminder[]
  docNoFor: (reminderOrderId: string) => string
  onToggle: () => void
  onMarkPaid: () => void
  onRemind: () => void
}) {
  const { o, cName, cType, out, daysOver, role, expanded, history, docNoFor, onToggle, onMarkPaid, onRemind } = props
  return (
    <>
      <tr
        className="clickable"
        style={expanded ? { background: 'var(--paper-2)' } : undefined}
        onClick={onToggle}
        title="Click to see follow-up history"
      >
        <td><strong>{o.docNo}</strong></td>
        <td>
          <div>{cName}</div>
          {cType === 'government' ? (
            <span className="badge info" title="Government clients typically pay 1–2 months late" style={{ marginTop: 3 }}>
              GOV — pays late 1–2 months
            </span>
          ) : (
            <span className="muted" style={{ fontSize: 11.5 }}>normal</span>
          )}
        </td>
        <td>{fmtDate(o.date)}</td>
        <td>
          {o.dueDate ? fmtDate(o.dueDate) : <span className="muted">—</span>}
          {daysOver > 0 && (
            <div style={{ color: 'var(--bad)', fontWeight: 700, fontSize: 12, marginTop: 1 }}>{daysOver}d overdue</div>
          )}
        </td>
        <td className="num">{RM(orderTotal(o))}</td>
        <td className="num">{RM(orderPaid(o))}</td>
        <td className="num"><strong>{RM(out)}</strong></td>
        <td><span className="tag">{TERMS_LABEL[o.terms]}{o.terms === 'deposit-balance' && o.depositPct ? ` ${Math.round(o.depositPct * 100)}%` : ''}</span></td>
        {role === 'owner' && (
          <td style={{ whiteSpace: 'nowrap' }} onClick={(e) => e.stopPropagation()}>
            <button className="btn ghost small" style={{ marginRight: 6 }} onClick={onRemind}>Remind</button>
            <button className="btn small" onClick={onMarkPaid}>Mark paid</button>
          </td>
        )}
      </tr>
      {expanded && (
        <tr>
          <td colSpan={role === 'owner' ? 9 : 8} style={{ background: 'var(--paper)' }}>
            <div style={{ padding: '10px 6px 6px' }}>
              <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 8 }}>
                Follow-up history — {cName}
                <span className="muted" style={{ fontWeight: 500, fontSize: 12 }}> ({history.length} logged)</span>
              </div>
              {history.length === 0 ? (
                <div className="empty" style={{ padding: '14px 20px' }}>
                  <span className="empty-icon">◔</span>
                  No reminders sent yet — the row above is where "I lupa sendiri" starts.
                </div>
              ) : (
                <div style={{ borderLeft: '2px solid var(--line-2)', marginLeft: 4, paddingLeft: 18 }}>
                  {history.map((r) => (
                    <div key={r.id} style={{ position: 'relative', paddingBottom: 12 }}>
                      <span
                        style={{
                          position: 'absolute', left: -23.5, top: 4,
                          width: 9, height: 9, borderRadius: '50%',
                          background: r.channel === 'whatsapp' ? 'var(--ok)' : 'var(--info)',
                          boxShadow: '0 0 0 2px var(--paper)',
                        }}
                      />
                      <div style={{ fontSize: 13, fontWeight: 600 }}>
                        {r.channel === 'whatsapp' ? 'WhatsApp' : 'Email'} · {docNoFor(r.orderId)}
                        <span className="muted" style={{ fontWeight: 500 }}> · {fmtDate(r.sentAt)}</span>
                      </div>
                      {r.note && <div className="muted" style={{ fontSize: 12.5, marginTop: 1 }}>{r.note}</div>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </td>
        </tr>
      )}
    </>
  )
}

// ── Reminder modal (FR-3.3) ────────────────────────────────────────────────

function ReminderModal(props: {
  order: Order
  customerName: string
  canLog: boolean
  onClose: () => void
  onLog: (channel: ReminderChannel, note: string) => void
  toast: (msg: string) => void
}) {
  const { order, customerName, canLog, onClose, onLog, toast } = props
  const [channel, setChannel] = useState<ReminderChannel>('whatsapp')
  const [note, setNote] = useState('')
  const [showEmail, setShowEmail] = useState(false)
  const [copiedWa, setCopiedWa] = useState(false)
  const [copiedEmail, setCopiedEmail] = useState(false)

  const wa = whatsappReminderText(order, customerName)
  const subject = emailReminderSubject(order)
  const body = emailReminderBody(order, customerName)

  const copyWa = async () => {
    const ok = await copyText(wa)
    toast(ok ? 'WhatsApp message copied — paste and send' : 'Copy failed — select the text manually')
    if (ok) {
      setCopiedWa(true)
      setTimeout(() => setCopiedWa(false), 2200)
    }
  }

  const copyEmail = async () => {
    const ok = await copyText(`Subject: ${subject}\n\n${body}`)
    toast(ok ? 'Email draft copied' : 'Copy failed — select the text manually')
    if (ok) {
      setCopiedEmail(true)
      setTimeout(() => setCopiedEmail(false), 2200)
    }
  }

  return (
    <div
      className="scrim"
      style={{ display: 'grid', placeItems: 'center', padding: 24 }}
      onClick={onClose}
    >
      <div
        className="card"
        style={{ maxWidth: 620, width: '100%', maxHeight: '88vh', overflowY: 'auto' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
          <div>
            <h2 className="section-title" style={{ fontFamily: 'var(--font-display)', fontSize: 19, margin: 0 }}>
              Send a reminder
            </h2>
            <p className="muted" style={{ margin: '2px 0 0', fontSize: 12.5 }}>
              {order.docNo} · {customerName} · {RM(orderOutstanding(order))} outstanding
            </p>
          </div>
          <button className="btn ghost small" onClick={onClose} aria-label="Close">✕</button>
        </div>

        {/* channel switch */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 16 }}>
          <span className="muted" style={{ fontSize: 11.5, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.6 }}>Channel</span>
          <div style={{ display: 'inline-flex', gap: 3, background: 'var(--paper-2)', borderRadius: 9, padding: 3 }}>
            {(['whatsapp', 'email'] as const).map((ch) => (
              <button
                key={ch}
                onClick={() => setChannel(ch)}
                style={{
                  border: 'none', borderRadius: 7, padding: '5px 14px', cursor: 'pointer',
                  fontFamily: 'var(--font-ui)', fontSize: 12.5, fontWeight: 600,
                  background: channel === ch ? 'var(--card)' : 'transparent',
                  color: channel === ch ? 'var(--ink)' : 'var(--ink-2)',
                  boxShadow: channel === ch ? '0 1px 3px rgba(36,31,28,0.12)' : 'none',
                }}
              >
                {ch === 'whatsapp' ? 'WhatsApp' : 'Email'}
              </button>
            ))}
          </div>
        </div>

        {/* WhatsApp message — chat-style bubble */}
        <div style={{ marginTop: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 7 }}>
            <span style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--ok)', flex: 'none' }} />
            <span style={{ fontSize: 12.5, fontWeight: 700 }}>{customerName}</span>
            <span className="muted" style={{ fontSize: 11.5 }}>WhatsApp · ready to send</span>
          </div>
          <pre
            className="preserve"
            style={{
              borderRadius: 14, borderTopLeftRadius: 4,
              background: 'var(--paper)', border: '1px solid var(--line)',
              margin: 0,
            }}
          >
            {wa}
          </pre>
          <button className="btn small" style={{ marginTop: 10 }} onClick={copyWa}>
            {copiedWa ? '✓ Copied' : 'Copy WhatsApp message'}
          </button>
        </div>

        {/* Email draft — collapsible */}
        <div style={{ marginTop: 16, borderTop: '1px solid var(--line)', paddingTop: 12 }}>
          <button
            className="btn ghost small"
            onClick={() => setShowEmail(!showEmail)}
            style={{ width: '100%', justifyContent: 'space-between' }}
          >
            <span>✉ &nbsp;Email draft (alternative)</span>
            <span className="muted">{showEmail ? '▴' : '▾'}</span>
          </button>
          {showEmail && (
            <div style={{ marginTop: 10 }}>
              <label className="field" style={{ marginBottom: 8 }}>
                Subject
                <input readOnly value={subject} />
              </label>
              <pre className="preserve" style={{ marginTop: 0 }}>{body}</pre>
              <button className="btn small" onClick={copyEmail}>
                {copiedEmail ? '✓ Copied' : 'Copy email draft'}
              </button>
            </div>
          )}
        </div>

        {/* Log */}
        {canLog ? (
          <>
            <label className="field" style={{ marginTop: 16 }}>
              Note (optional — who you spoke to, what they said)
              <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Spoke to the department contact, will process this week" />
            </label>
            <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
              <button className="btn" onClick={() => onLog(channel, note)}>
                Log reminder ({channel})
              </button>
              <button className="btn ghost" onClick={onClose}>Cancel</button>
            </div>
            <p className="muted" style={{ fontSize: 12, margin: '10px 0 0' }}>
              Logging records it in the follow-up history so nothing is forgotten ("I lupa sendiri" — no more).
            </p>
          </>
        ) : (
          <p className="muted" style={{ fontSize: 12, marginTop: 14 }}>
            Only the owner can log reminders.
          </p>
        )}
      </div>
    </div>
  )
}
