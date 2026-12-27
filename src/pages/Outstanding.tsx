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
          <div className="k-label">Deposit due vs balance</div>
          <div className="k-value" style={{ fontSize: 18 }}>{RM(depositDue)} <span className="muted" style={{ fontWeight: 400 }}>deposit</span></div>
          <div className="k-value" style={{ fontSize: 18 }}>{RM(balanceDue)} <span className="muted" style={{ fontWeight: 400 }}>balance</span></div>
        </div>
        <div className="card kpi warn">
          <div className="k-label">Overdue</div>
          <div className="k-value">{overdue.length}</div>
          <div className="k-note">{RM(overdueTotal)} past due date</div>
        </div>
        <div className="card">
          <div className="k-label" style={{ fontSize: 12, color: 'var(--ink-soft)', textTransform: 'uppercase', letterSpacing: 0.5 }}>Aging</div>
          {AGING_BUCKETS.map((b) => (
            <div key={b} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
              <span className="muted">{b}</span>
              <strong>{agingCounts.get(b) || 0}</strong>
            </div>
          ))}
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
            <span className="muted">no due date</span>
            <strong>{agingCounts.get('no due date') || 0}</strong>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="card">
        <h2 className="section-title">Outstanding invoices</h2>
        {orders.length === 0 ? (
          <p className="muted">Nothing outstanding. Semua sudah bayar. ✨</p>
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
        style={{ cursor: 'pointer', background: expanded ? 'var(--yellow-soft)' : undefined }}
        onClick={onToggle}
        title="Click to see follow-up history"
      >
        <td><strong>{o.docNo}</strong></td>
        <td>
          <div>{cName}</div>
          {cType === 'government' ? (
            <span className="badge info" title="Government clients typically pay 1–2 months late" style={{ marginTop: 2 }}>
              GOV — pays late 1–2 months
            </span>
          ) : (
            <span className="muted" style={{ fontSize: 11.5 }}>normal</span>
          )}
        </td>
        <td>{fmtDate(o.date)}</td>
        <td>
          {o.dueDate ? fmtDate(o.dueDate) : <span className="muted">—</span>}
          {daysOver > 0 && <div style={{ color: 'var(--bad)', fontWeight: 600, fontSize: 12 }}>{daysOver}d overdue</div>}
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
            <div style={{ padding: '4px 0' }}>
              <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 6 }}>Follow-up history — {cName}</div>
              {history.length === 0 ? (
                <div className="muted" style={{ fontSize: 13 }}>No reminders sent yet.</div>
              ) : (
                <table className="tbl">
                  <thead>
                    <tr><th>Channel</th><th>Date</th><th>Invoice</th><th>Note</th></tr>
                  </thead>
                  <tbody>
                    {history.map((r) => (
                      <tr key={r.id}>
                        <td>{r.channel === 'whatsapp' ? '💬 WhatsApp' : '✉️ Email'}</td>
                        <td>{fmtDate(r.sentAt)}</td>
                        <td>{docNoFor(r.orderId)}</td>
                        <td className="muted">{r.note ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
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

  const wa = whatsappReminderText(order, customerName)
  const subject = emailReminderSubject(order)
  const body = emailReminderBody(order, customerName)

  return (
    <div
      style={{ position: 'fixed', inset: 0, background: 'rgba(43,39,36,0.45)', display: 'grid', placeItems: 'center', zIndex: 50, padding: 20 }}
      onClick={onClose}
    >
      <div
        className="card"
        style={{ maxWidth: 640, width: '100%', maxHeight: '88vh', overflowY: 'auto', background: '#fff' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <h2 className="section-title" style={{ margin: 0 }}>
            Send a reminder — {order.docNo} · {customerName}
          </h2>
          <button className="btn ghost small" onClick={onClose}>Close</button>
        </div>

        <div className="mt" style={{ marginBottom: 8, fontSize: 13 }}>
          Channel:{' '}
          <label style={{ marginRight: 14, fontWeight: 600 }}>
            <input type="radio" name="rem-channel" checked={channel === 'whatsapp'} onChange={() => setChannel('whatsapp')} style={{ width: 'auto', marginRight: 4 }} />
            WhatsApp
          </label>
          <label style={{ fontWeight: 600 }}>
            <input type="radio" name="rem-channel" checked={channel === 'email'} onChange={() => setChannel('email')} style={{ width: 'auto', marginRight: 4 }} />
            Email
          </label>
        </div>

        <h3 className="section-title" style={{ fontSize: 13 }}>WhatsApp message (ready to send)</h3>
        <pre className="preserve">{wa}</pre>
        <button
          className="btn ghost small"
          style={{ marginTop: 8 }}
          onClick={async () => {
            const ok = await copyText(wa)
            toast(ok ? 'WhatsApp message copied — paste and send' : 'Copy failed — select the text manually')
          }}
        >
          Copy WhatsApp message
        </button>

        <h3 className="section-title" style={{ fontSize: 13, marginTop: 16 }}>Email draft</h3>
        <div className="field" style={{ marginBottom: 6 }}>
          <label className="field" style={{ marginBottom: 6 }}>
            Subject
            <input readOnly value={subject} />
          </label>
          <pre className="preserve" style={{ marginTop: 0 }}>{body}</pre>
        </div>
        <button
          className="btn ghost small"
          onClick={async () => {
            const ok = await copyText(`Subject: ${subject}\n\n${body}`)
            toast(ok ? 'Email draft copied' : 'Copy failed — select the text manually')
          }}
        >
          Copy email draft
        </button>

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
