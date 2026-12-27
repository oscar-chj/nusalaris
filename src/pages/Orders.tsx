// FR-2 Sales & invoicing — order list, new sale, new catering order,
// order detail drawer with document preview (invoice/PO/receipt) and payments.
import { useMemo, useState, type CSSProperties } from 'react'
import type {
  Channel,
  Customer,
  CustomerType,
  Order,
  OrderStatus,
  PaymentMethod,
  PaymentTerms,
  Product,
} from '../types'
import {
  RM,
  fmtDate,
  today,
  orderTotal,
  orderPaid,
  orderOutstanding,
  depositAmount,
  isOverdue,
  nextDocNo,
} from '../lib/domain'
import { useStore } from '../lib/store'
import { PageHead } from '../App'

// ── helpers ────────────────────────────────────────────────────────────────

const plusDays = (iso: string, n: number): string =>
  new Date(new Date(iso).getTime() + n * 86400000).toISOString().slice(0, 10)

interface DraftLine {
  productId: string
  qty: number
  unitPrice: number
}

const docTypeLabel = (t: Order['docType']): string =>
  t === 'INV' ? 'INVOICE' : t === 'PO' ? 'PURCHASE ORDER' : 'RECEIPT'

const termsLabel: Record<PaymentTerms, string> = {
  'deposit-balance': 'Deposit + balance after event',
  'gov-end': 'Government — pay at end of programme',
  'trust-end': 'Trust basis — pay after event',
  immediate: 'Immediate payment',
}

const methodLabel: Record<PaymentMethod, string> = {
  cash: 'Cash',
  qr: 'DuitNow QR',
  transfer: 'Bank transfer',
}

function statusBadge(o: Order) {
  const cls =
    o.status === 'paid' ? 'ok' : o.status === 'partial' ? 'warn' : o.status === 'awaiting' ? 'bad' : 'muted'
  const text = o.status === 'awaiting' ? 'awaiting payment' : o.status
  return (
    <span className={`badge ${cls}`}>
      {text}
      {isOverdue(o) ? ' · overdue' : ''}
    </span>
  )
}

// ── line item editor (shared by both forms) ───────────────────────────────

function LineEditor({
  products,
  lines,
  setLines,
}: {
  products: Product[]
  lines: DraftLine[]
  setLines: (l: DraftLine[]) => void
}) {
  const setLine = (i: number, patch: Partial<DraftLine>) =>
    setLines(lines.map((l, k) => (k === i ? { ...l, ...patch } : l)))

  const total = lines.reduce((s, l) => s + (l.productId ? l.qty * l.unitPrice : 0), 0)

  return (
    <div>
      <table className="tbl">
        <thead>
          <tr>
            <th>Item</th>
            <th style={{ width: 90 }}>Qty</th>
            <th style={{ width: 120 }}>Unit price (RM)</th>
            <th style={{ width: 110 }} className="num">Amount</th>
            <th style={{ width: 40 }} />
          </tr>
        </thead>
        <tbody>
          {lines.map((l, i) => (
            <tr key={i}>
              <td>
                <select
                  value={l.productId}
                  onChange={(e) => {
                    const p = products.find((x) => x.id === e.target.value)
                    setLine(i, { productId: e.target.value, unitPrice: p ? p.price : l.unitPrice })
                  }}
                >
                  <option value="">— select —</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.unit})
                    </option>
                  ))}
                </select>
              </td>
              <td>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={l.qty}
                  onChange={(e) => setLine(i, { qty: Number(e.target.value) })}
                />
              </td>
              <td>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={l.unitPrice}
                  onChange={(e) => setLine(i, { unitPrice: Number(e.target.value) })}
                />
              </td>
              <td className="num">{RM(l.qty * l.unitPrice)}</td>
              <td>
                <button
                  type="button"
                  className="btn ghost small"
                  onClick={() => setLines(lines.filter((_, k) => k !== i))}
                  aria-label="Remove line"
                >
                  ✕
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
        <button type="button" className="btn ghost small" onClick={() => setLines([...lines, { productId: '', qty: 1, unitPrice: 0 }])}>
          + Add item
        </button>
        <strong style={{ fontVariantNumeric: 'tabular-nums' }}>Total: {RM(total)}</strong>
      </div>
    </div>
  )
}

// ── document preview (printable) — styled like a real invoice sheet ───────

function DocPreview({ order, customer, products }: { order: Order; customer?: Customer; products: Product[] }) {
  const total = orderTotal(order)
  const dep = depositAmount(order)
  const paid = orderPaid(order)
  const out = orderOutstanding(order)
  const productName = (id: string) => products.find((p) => p.id === id)?.name ?? '—'

  const th: CSSProperties = {
    textAlign: 'left', fontSize: 10.5, textTransform: 'uppercase', letterSpacing: 0.8,
    color: 'var(--ink-3)', fontWeight: 600, padding: '7px 8px', borderBottom: '2px solid var(--red)',
  }
  const thNum: CSSProperties = { ...th, textAlign: 'right' }
  const td: CSSProperties = { padding: '7px 8px', borderBottom: '1px solid var(--line)', fontSize: 13 }
  const tdNum: CSSProperties = { ...td, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }

  return (
    <div
      className="doc-print"
      style={{
        background: '#fff',
        border: '1px solid var(--line-2)',
        borderRadius: 8,
        padding: '26px 30px',
        boxShadow: 'var(--shadow-2)',
        fontFamily: 'var(--font-ui)',
      }}
    >
      <style>{`
        @media print {
          body * { visibility: hidden !important; }
          .doc-print, .doc-print * { visibility: visible !important; }
          .doc-print {
            position: fixed; left: 0; top: 0; width: 100%;
            border: none; padding: 0; background: #fff;
          }
          .drawer-overlay { background: none !important; }
          .drawer-panel { overflow: visible !important; }
        }
      `}</style>

      {/* business header — brand mark + doc identity */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16 }}>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <div
            style={{
              width: 44, height: 44, borderRadius: 11, flex: 'none',
              background: 'linear-gradient(140deg, var(--red) 0%, var(--red-dark) 100%)',
              display: 'grid', placeItems: 'center',
              color: 'var(--yellow)', fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 23,
              boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.14), 0 2px 6px rgba(0,0,0,0.2)',
            }}
          >
            N
          </div>
          <div>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 21, fontWeight: 700, letterSpacing: 0.2 }}>
              Kedai Makan Sihat
            </div>
            <div style={{ fontSize: 12, color: 'var(--ink-3)', marginTop: 1 }}>District A, Selangor</div>
          </div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: 10.5, textTransform: 'uppercase', letterSpacing: 1.6, color: 'var(--ink-3)', fontWeight: 700 }}>
            {docTypeLabel(order.docType)}
          </div>
          <div style={{ fontFamily: 'var(--font-display)', fontSize: 17, fontWeight: 700, marginTop: 2 }}>
            {order.docNo}
          </div>
          <div style={{ fontSize: 12, color: 'var(--ink-2)', marginTop: 3 }}>Date: {fmtDate(order.date)}</div>
          {order.dueDate && <div style={{ fontSize: 12, color: 'var(--ink-2)' }}>Due: {fmtDate(order.dueDate)}</div>}
        </div>
      </div>

      <div style={{ height: 2, background: 'var(--red)', borderRadius: 2, margin: '14px 0 12px' }} />

      {/* bill to */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 12 }}>
        <div>
          <div style={{ fontSize: 10.5, textTransform: 'uppercase', letterSpacing: 1, color: 'var(--ink-3)', fontWeight: 600, marginBottom: 3 }}>
            Bill to
          </div>
          <div style={{ fontWeight: 700, fontSize: 14 }}>{customer?.name ?? '—'}</div>
          <div style={{ color: 'var(--ink-2)', fontSize: 12.5 }}>
            {customer?.type === 'government' ? 'Government customer' : 'Customer'} · {customer?.phone ?? '-'}
          </div>
        </div>
        <div style={{ textAlign: 'right', fontSize: 12, color: 'var(--ink-2)' }}>
          {termsLabel[order.terms]}
        </div>
      </div>

      {/* itemized lines */}
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr>
            <th style={th}>Item</th>
            <th style={thNum}>Qty</th>
            <th style={thNum}>Unit price</th>
            <th style={thNum}>Amount</th>
          </tr>
        </thead>
        <tbody>
          {order.lines.map((l, i) => (
            <tr key={i}>
              <td style={td}>{productName(l.productId)}</td>
              <td style={tdNum}>{l.qty}</td>
              <td style={tdNum}>{RM(l.unitPrice)}</td>
              <td style={tdNum}>{RM(l.qty * l.unitPrice)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* totals */}
      <div style={{ marginTop: 12, marginLeft: 'auto', width: 290, fontSize: 13 }}>
        <Row label="Subtotal" value={RM(total)} />
        {dep > 0 && <Row label={`Deposit (${Math.round((order.depositPct ?? 0) * 100)}%)`} value={'− ' + RM(dep)} />}
        {paid > 0 && <Row label="Received to date" value={'− ' + RM(paid)} />}
        <div style={{ borderTop: '2px solid var(--red)', marginTop: 6, paddingTop: 7, display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <span style={{ fontWeight: 700, fontSize: 13.5 }}>{out > 0.005 ? 'Balance / Outstanding' : 'Fully paid'}</span>
          <span style={{ fontWeight: 700, fontSize: 16, fontVariantNumeric: 'tabular-nums', color: out > 0.005 ? 'var(--red)' : 'var(--ok)' }}>
            {RM(out)}
          </span>
        </div>
      </div>

      <div style={{ marginTop: 20, paddingTop: 12, borderTop: '1px dashed var(--line-2)', fontSize: 12, color: 'var(--ink-3)', textAlign: 'center' }}>
        Terima kasih atas sokongan anda — Kedai Makan Sihat
      </div>
    </div>
  )
}

function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0', fontWeight: bold ? 700 : 400, fontVariantNumeric: 'tabular-nums' }}>
      <span style={{ color: 'var(--ink-2)' }}>{label}</span>
      <span>{value}</span>
    </div>
  )
}

// ── main page ──────────────────────────────────────────────────────────────

export default function Orders({ toast }: { toast: (msg: string) => void }) {
  const { data, role, update, addPayment } = useStore()
  const isOwner = role === 'owner'

  // filters
  const [fChannel, setFChannel] = useState<'all' | Channel>('all')
  const [fStatus, setFStatus] = useState<'all' | OrderStatus | 'overdue'>('all')
  const [fCustType, setFCustType] = useState<'all' | CustomerType>('all')

  // form state
  const [mode, setMode] = useState<'none' | 'sale' | 'catering'>('none')

  // drawer
  const [openId, setOpenId] = useState<string | null>(null)
  const openOrder = data.orders.find((o) => o.id === openId)

  const customerName = (id: string) => data.customers.find((c) => c.id === id)?.name ?? '—'

  const filtered = useMemo(() => {
    return [...data.orders]
      .filter((o) => fChannel === 'all' || o.channel === fChannel)
      .filter((o) =>
        fStatus === 'all' ? true : fStatus === 'overdue' ? isOverdue(o) : o.status === fStatus
      )
      .filter((o) => {
        if (fCustType === 'all') return true
        const c = data.customers.find((x) => x.id === o.customerId)
        return c?.type === fCustType
      })
      .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
  }, [data.orders, data.customers, fChannel, fStatus, fCustType])

  return (
    <div>
      <PageHead title="Sales & Invoices" sub="Every sale, catering order and document in one place — open a row to see the full invoice and its payments.">
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn" title="Key in a day's sales" onClick={() => setMode(mode === 'sale' ? 'none' : 'sale')}>
            + New sale
          </button>
          {isOwner && (
            <button className="btn ghost" onClick={() => setMode(mode === 'catering' ? 'none' : 'catering')}>
              + New catering order
            </button>
          )}
        </div>
      </PageHead>

      {mode === 'sale' && (
        <SaleForm
          customers={data.customers}
          products={data.products.filter((p) => p.category !== 'Catering')}
          nextDocNo={() => nextDocNo('RCP', data.orders)}
          onCancel={() => setMode('none')}
          onSave={(lines, customerId, channel, date, method) => {
            const total = lines.reduce((s, l) => s + l.qty * l.unitPrice, 0)
            const id = `o-${Date.now()}`
            const o: Order = {
              id,
              docNo: nextDocNo('RCP', data.orders),
              docType: 'RCP',
              type: 'sale',
              channel,
              customerId,
              date,
              dueDate: date,
              lines,
              terms: 'immediate',
              status: 'awaiting',
              payments: [],
            }
            update('orders', [...data.orders, o])
            if (method === 'cash') {
              addPayment(id, { method: 'cash', amount: total, date, matchedBy: 'cash-entry' })
              toast(`${o.docNo} recorded — paid by cash (${RM(total)})`)
            } else {
              toast(`${o.docNo} recorded — awaiting ${methodLabel[method]} payment`)
            }
            setMode('none')
          }}
        />
      )}

      {mode === 'catering' && isOwner && (
        <CateringForm
          customers={data.customers}
          products={data.products}
          nextDocNo={(dt) => nextDocNo(dt, data.orders)}
          onCancel={() => setMode('none')}
          onSave={(payload) => {
            const id = `o-${Date.now()}`
            const o: Order = {
              id,
              docNo: nextDocNo(payload.docType, data.orders),
              docType: payload.docType,
              type: 'catering',
              channel: 'catering',
              customerId: payload.customerId,
              date: payload.eventDate,
              dueDate: payload.dueDate,
              lines: payload.lines,
              depositPct: payload.depositPct,
              terms: payload.terms,
              status: 'awaiting',
              payments: [],
              notes: payload.notes,
            }
            update('orders', [...data.orders, o])
            const dep = depositAmount(o)
            toast(
              `${o.docNo} created${dep > 0 ? ' — deposit ${RM(dep)} to collect' : ' — no deposit'} (${termsLabel[payload.terms]})`
            )
            setMode('none')
          }}
        />
      )}

      <div className="card mb">
        <div className="form-grid">
          <label className="field">
            Channel
            <select value={fChannel} onChange={(e) => setFChannel(e.target.value as 'all' | Channel)}>
              <option value="all">All channels</option>
              <option value="kiosk">Kiosk</option>
              <option value="workshop">Workshop</option>
              <option value="event">Event</option>
              <option value="whatsapp">WhatsApp</option>
              <option value="catering">Catering</option>
            </select>
          </label>
          <label className="field">
            Status
            <select
              value={fStatus}
              onChange={(e) => setFStatus(e.target.value as 'all' | OrderStatus | 'overdue')}
            >
              <option value="all">All statuses</option>
              <option value="paid">Paid</option>
              <option value="partial">Partial</option>
              <option value="awaiting">Awaiting payment</option>
              <option value="draft">Draft</option>
              <option value="overdue">Overdue</option>
            </select>
          </label>
          <label className="field">
            Customer type
            <select value={fCustType} onChange={(e) => setFCustType(e.target.value as 'all' | CustomerType)}>
              <option value="all">All customers</option>
              <option value="normal">Normal</option>
              <option value="government">Government</option>
            </select>
          </label>
        </div>
      </div>

      <div className="card">
        <table className="tbl">
          <thead>
            <tr>
              <th>Doc no</th>
              <th>Date</th>
              <th>Customer</th>
              <th>Type</th>
              <th>Channel</th>
              <th className="num">Total</th>
              <th className="num">Paid</th>
              <th className="num">Outstanding</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((o) => (
              <tr key={o.id} className="clickable" onClick={() => setOpenId(o.id)}>
                <td style={{ fontWeight: 600 }}>{o.docNo}</td>
                <td className="muted">{fmtDate(o.date)}</td>
                <td>{customerName(o.customerId)}</td>
                <td>{o.type}</td>
                <td>
                  <span className="tag">{o.channel}</span>
                </td>
                <td className="num">{RM(orderTotal(o))}</td>
                <td className="num">{RM(orderPaid(o))}</td>
                <td className="num" style={{ fontWeight: orderOutstanding(o) > 0 ? 700 : 400, color: orderOutstanding(o) > 0 ? 'var(--bad)' : undefined }}>
                  {RM(orderOutstanding(o))}
                </td>
                <td>{statusBadge(o)}</td>
              </tr>
            ))}
            {!filtered.length && (
              <tr>
                <td colSpan={9}>
                  <div className="empty">
                    <span className="empty-icon">▤</span>
                    No orders match these filters.
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {openOrder && (
        <OrderDrawer
          key={`${openOrder.id}-${openOrder.payments.length}`}
          order={openOrder}
          customer={data.customers.find((c) => c.id === openOrder.customerId)}
          products={data.products}
          isOwner={isOwner}
          onClose={() => setOpenId(null)}
          onRecordPayment={(amount, method, date) => {
            addPayment(openOrder.id, { amount, method, date, matchedBy: 'manual' })
            toast(`${RM(amount)} received on ${openOrder.docNo} (${methodLabel[method]})`)
          }}
          onMarkPaid={() => {
            const out = orderOutstanding(openOrder)
            addPayment(openOrder.id, { amount: out, method: 'transfer', date: today(), matchedBy: 'manual' })
            toast(`${openOrder.docNo} marked fully paid`)
          }}
          onDelete={() => {
            update('orders', data.orders.filter((x) => x.id !== openOrder.id))
            toast(`${openOrder.docNo} deleted`)
            setOpenId(null)
          }}
        />
      )}
    </div>
  )
}

// ── new sale form (FR-2.1) ─────────────────────────────────────────────────

function SaleForm({
  customers,
  products,
  nextDocNo,
  onCancel,
  onSave,
}: {
  customers: Customer[]
  products: Product[]
  nextDocNo: () => string
  onCancel: () => void
  onSave: (lines: { productId: string; qty: number; unitPrice: number }[], customerId: string, channel: Channel, date: string, method: PaymentMethod) => void
}) {
  const [customerId, setCustomerId] = useState('c1')
  const [channel, setChannel] = useState<Channel>('kiosk')
  const [date, setDate] = useState(today())
  const [method, setMethod] = useState<PaymentMethod>('cash')
  const [lines, setLines] = useState<DraftLine[]>([
    { productId: products[0]?.id ?? '', qty: 1, unitPrice: products[0]?.price ?? 0 },
  ])

  const valid = lines.length > 0 && lines.every((l) => l.productId && l.qty > 0 && l.unitPrice >= 0)
  const total = lines.reduce((s, l) => s + l.qty * l.unitPrice, 0)

  return (
    <div className="card mb">
      <h3 className="section-title">New sale · {nextDocNo()}</h3>
      <div className="form-grid mb">
        <label className="field">
          Customer
          <select value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Channel
          <select value={channel} onChange={(e) => setChannel(e.target.value as Channel)}>
            <option value="kiosk">Kiosk</option>
            <option value="workshop">Workshop</option>
            <option value="event">Event</option>
            <option value="whatsapp">WhatsApp</option>
          </select>
        </label>
        <label className="field">
          Date
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <label className="field">
          Payment method
          <select value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)}>
            <option value="cash">Cash (instantly paid)</option>
            <option value="qr">DuitNow QR (awaiting)</option>
            <option value="transfer">Bank transfer (awaiting)</option>
          </select>
        </label>
      </div>
      <LineEditor products={products} lines={lines} setLines={setLines} />
      <div style={{ display: 'flex', gap: 8, marginTop: 12, alignItems: 'center' }}>
        <button className="btn" disabled={!valid} onClick={() => onSave(lines, customerId, channel, date, method)}>
          Save sale {method === 'cash' ? `— ${RM(total)} paid` : ''}
        </button>
        <button className="btn ghost" onClick={onCancel}>
          Cancel
        </button>
        <span className="muted" style={{ fontSize: 12.5 }}>
          {method === 'cash'
            ? 'Cash: payment recorded instantly, receipt marked paid.'
            : 'QR / transfer: receipt issued as awaiting payment until matched or recorded.'}
        </span>
      </div>
    </div>
  )
}

// ── new catering order form (FR-2.2 / FR-2.3) ─────────────────────────────

interface CateringPayload {
  docType: Order['docType']
  customerId: string
  eventDate: string
  dueDate: string
  lines: { productId: string; qty: number; unitPrice: number }[]
  depositPct?: number
  terms: PaymentTerms
  notes: string
}

function CateringForm({
  customers,
  products,
  nextDocNo,
  onCancel,
  onSave,
}: {
  customers: Customer[]
  products: Product[]
  nextDocNo: (dt: Order['docType']) => string
  onCancel: () => void
  onSave: (p: CateringPayload) => void
}) {
  const [docType, setDocType] = useState<Order['docType']>('INV')
  const [customerId, setCustomerId] = useState(customers.find((c) => c.type !== 'government')?.id ?? customers[0]?.id ?? 'c1')
  const [eventDate, setEventDate] = useState(plusDays(today(), 14))
  const [dueDate, setDueDate] = useState(plusDays(plusDays(today(), 14), 14))
  const [dueTouched, setDueTouched] = useState(false)
  const [depositPct, setDepositPct] = useState(50)
  const [terms, setTerms] = useState<PaymentTerms>('deposit-balance')
  const [notes, setNotes] = useState('')
  const [lines, setLines] = useState<DraftLine[]>([
    { productId: 'p7', qty: 1, unitPrice: 350 },
  ])

  const cust = customers.find((c) => c.id === customerId)
  const valid = lines.length > 0 && lines.every((l) => l.productId && l.qty > 0 && l.unitPrice >= 0)
  const total = lines.reduce((s, l) => s + l.qty * l.unitPrice, 0)
  const dep = (depositPct / 100) * total

  const onEventDate = (d: string) => {
    setEventDate(d)
    if (!dueTouched) setDueDate(plusDays(d, 14))
  }

  return (
    <div className="card mb">
      <h3 className="section-title">New catering order · {nextDocNo(docType)}</h3>
      <div className="form-grid mb">
        <label className="field">
          Document type
          <select value={docType} onChange={(e) => setDocType(e.target.value as Order['docType'])}>
            <option value="INV">INV — Invoice</option>
            <option value="PO">PO — Purchase order (gov procurement)</option>
            <option value="RCP">RCP — Receipt</option>
          </select>
        </label>
        <label className="field">
          Customer{cust?.type === 'government' ? ' (government)' : ''}
          <select value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
                {c.type === 'government' ? ' — gov' : ''}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Event date
          <input type="date" value={eventDate} onChange={(e) => onEventDate(e.target.value)} />
        </label>
        <label className="field">
          Payment due date
          <input
            type="date"
            value={dueDate}
            onChange={(e) => {
              setDueTouched(true)
              setDueDate(e.target.value)
            }}
          />
        </label>
        <label className="field">
          Deposit % (0–100)
          <input
            type="number"
            min={0}
            max={100}
            value={depositPct}
            onChange={(e) => setDepositPct(Math.max(0, Math.min(100, Number(e.target.value))))}
          />
        </label>
        <label className="field">
          Payment terms
          <select value={terms} onChange={(e) => setTerms(e.target.value as PaymentTerms)}>
            <option value="deposit-balance">Deposit + balance after event</option>
            <option value="gov-end">Government — pay at end of programme</option>
            <option value="trust-end">Trust basis — pay after event (no deposit)</option>
          </select>
        </label>
      </div>
      <LineEditor products={products} lines={lines} setLines={setLines} />
      <label className="field mt" style={{ maxWidth: 420 }}>
        Notes
        <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Event details, contact person…" />
      </label>
      <div style={{ display: 'flex', gap: 8, marginTop: 12, alignItems: 'center', flexWrap: 'wrap' }}>
        <button
          className="btn"
          disabled={!valid}
          onClick={() =>
            onSave({
              docType,
              customerId,
              eventDate,
              dueDate,
              lines,
              depositPct: depositPct > 0 ? depositPct / 100 : undefined,
              terms,
              notes,
            })
          }
        >
          Save catering order
        </button>
        <button className="btn ghost" onClick={onCancel}>
          Cancel
        </button>
        <span className="muted" style={{ fontSize: 12.5, fontVariantNumeric: 'tabular-nums' }}>
          Total {RM(total)}
          {depositPct > 0 && ` · deposit ${RM(dep)} (${depositPct}%) · balance ${RM(total - dep)}`} · {termsLabel[terms]}
        </span>
      </div>
    </div>
  )
}

// ── order detail drawer (FR-2.3 / FR-2.5 / FR-3.1) ────────────────────────

function OrderDrawer({
  order,
  customer,
  products,
  isOwner,
  onClose,
  onRecordPayment,
  onMarkPaid,
  onDelete,
}: {
  order: Order
  customer?: Customer
  products: Product[]
  isOwner: boolean
  onClose: () => void
  onRecordPayment: (amount: number, method: PaymentMethod, date: string) => void
  onMarkPaid: () => void
  onDelete: () => void
}) {
  const total = orderTotal(order)
  const paid = orderPaid(order)
  const out = orderOutstanding(order)
  const dep = depositAmount(order)

  const [payAmt, setPayAmt] = useState(String(out > 0 ? out.toFixed(2) : ''))
  const [payMethod, setPayMethod] = useState<PaymentMethod>('transfer')
  const [payDate, setPayDate] = useState(today())

  const payValid = Number(payAmt) > 0

  return (
    <div
      className="drawer-overlay scrim"
      style={{ display: 'flex', justifyContent: 'flex-end' }}
      onClick={onClose}
    >
      <div
        className="drawer-panel"
        style={{
          background: 'var(--paper)',
          width: 'min(680px, 96vw)',
          height: '100vh',
          overflowY: 'auto',
          padding: '20px 24px 44px',
          boxShadow: '-6px 0 28px rgba(36,31,28,0.28)',
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* drawer header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
          <div>
            <h2 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: 22, fontWeight: 600, letterSpacing: 0.2 }}>
              {order.docNo}
            </h2>
            <div className="muted" style={{ fontSize: 12.5, marginTop: 3 }}>
              {docTypeLabel(order.docType)} · {order.type} · {order.channel} · {fmtDate(order.date)}
              {order.dueDate ? ` · due ${fmtDate(order.dueDate)}` : ''}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            {statusBadge(order)}
            <button className="btn ghost small" onClick={onClose}>
              ✕
            </button>
          </div>
        </div>

        {/* customer summary */}
        <div className="card">
          <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', alignItems: 'center' }}>
            <div>
              <div className="k-label" style={{ fontSize: 10.5, color: 'var(--ink-3)', textTransform: 'uppercase', letterSpacing: 0.8, fontWeight: 600 }}>
                Customer
              </div>
              <div style={{ fontWeight: 700, fontSize: 14.5 }}>{customer?.name ?? '—'}</div>
              <div className="muted" style={{ fontSize: 12 }}>
                {customer?.type === 'government' ? 'Government' : 'Normal'} · {customer?.phone ?? '-'}
              </div>
            </div>
            <div style={{ marginLeft: 'auto', display: 'flex', gap: 22, textAlign: 'right' }}>
              <div>
                <div className="muted" style={{ fontSize: 10.5, textTransform: 'uppercase', letterSpacing: 0.8, fontWeight: 600 }}>Total</div>
                <div style={{ fontWeight: 700, fontSize: 15, fontVariantNumeric: 'tabular-nums' }}>{RM(total)}</div>
              </div>
              <div>
                <div className="muted" style={{ fontSize: 10.5, textTransform: 'uppercase', letterSpacing: 0.8, fontWeight: 600 }}>Received</div>
                <div style={{ fontWeight: 700, fontSize: 15, fontVariantNumeric: 'tabular-nums' }}>{RM(paid)}</div>
              </div>
              <div>
                <div className="muted" style={{ fontSize: 10.5, textTransform: 'uppercase', letterSpacing: 0.8, fontWeight: 600 }}>Outstanding</div>
                <div style={{ fontWeight: 700, fontSize: 15, fontVariantNumeric: 'tabular-nums', color: out > 0.005 ? 'var(--bad)' : 'var(--ok)' }}>
                  {RM(out)}
                </div>
              </div>
            </div>
          </div>
          {order.notes && (
            <div className="muted" style={{ fontSize: 12.5, marginTop: 10, paddingTop: 10, borderTop: '1px solid var(--line)' }}>
              ✎ {order.notes}
            </div>
          )}
        </div>

        {/* line items */}
        <div className="card">
          <h3 className="section-title">Line items</h3>
          <table className="tbl">
            <thead>
              <tr>
                <th>Item</th>
                <th className="num">Qty</th>
                <th className="num">Unit price</th>
                <th className="num">Amount</th>
              </tr>
            </thead>
            <tbody>
              {order.lines.map((l, i) => (
                <tr key={i}>
                  <td style={{ fontWeight: 600 }}>{products.find((p) => p.id === l.productId)?.name ?? l.productId}</td>
                  <td className="num">{l.qty}</td>
                  <td className="num">{RM(l.unitPrice)}</td>
                  <td className="num">{RM(l.qty * l.unitPrice)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div style={{ textAlign: 'right', marginTop: 8, fontSize: 13 }}>
            <div>
              <span className="muted">Terms:</span> {termsLabel[order.terms]}
            </div>
            <div style={{ fontWeight: 700, fontSize: 15, fontVariantNumeric: 'tabular-nums', marginTop: 2 }}>Total: {RM(total)}</div>
            {dep > 0 && (
              <div className="muted" style={{ fontVariantNumeric: 'tabular-nums' }}>
                Deposit ({Math.round((order.depositPct ?? 0) * 100)}%): {RM(dep)} · Balance: {RM(total - dep)}
              </div>
            )}
          </div>
        </div>

        {/* payments */}
        <div className="card">
          <h3 className="section-title">Payments</h3>
          {order.payments.length ? (
            <table className="tbl">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Method</th>
                  <th>Matched</th>
                  <th className="num">Amount</th>
                </tr>
              </thead>
              <tbody>
                {order.payments.map((p) => (
                  <tr key={p.id}>
                    <td>{fmtDate(p.date)}</td>
                    <td>{methodLabel[p.method]}</td>
                    <td className="muted">{p.matchedBy ?? '—'}</td>
                    <td className="num">{RM(p.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="empty">
              <span className="empty-icon">✉</span>
              No payments recorded yet.
            </div>
          )}

          {isOwner && (
            <div className="mt">
              <div className="form-grid">
                <label className="field">
                  Amount (RM)
                  <input type="number" min={0} step="0.01" value={payAmt} onChange={(e) => setPayAmt(e.target.value)} />
                </label>
                <label className="field">
                  Method
                  <select value={payMethod} onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}>
                    <option value="transfer">Bank transfer</option>
                    <option value="cash">Cash</option>
                    <option value="qr">DuitNow QR</option>
                  </select>
                </label>
                <label className="field">
                  Date
                  <input type="date" value={payDate} onChange={(e) => setPayDate(e.target.value)} />
                </label>
              </div>
              <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
                <button className="btn small" disabled={!payValid} onClick={() => onRecordPayment(Number(payAmt), payMethod, payDate)}>
                  Record payment
                </button>
                <button className="btn ghost small" disabled={out <= 0.005} onClick={onMarkPaid}>
                  Mark fully paid ({RM(out)})
                </button>
                <button
                  className="btn ghost small"
                  style={{ marginLeft: 'auto', color: 'var(--bad)', borderColor: 'var(--bad)' }}
                  onClick={onDelete}
                >
                  Delete order
                </button>
              </div>
            </div>
          )}
        </div>

        {/* document preview — the wow moment */}
        <h3 className="section-title no-print" style={{ marginBottom: 10 }}>Document preview</h3>
        <div className="no-print" style={{ display: 'flex', gap: 8, marginBottom: 12, alignItems: 'center' }}>
          <button className="btn small" onClick={() => window.print()}>
            Print {docTypeLabel(order.docType).toLowerCase()}
          </button>
          <span className="muted" style={{ fontSize: 12 }}>
            Archive: document retrievable from this order (FR-2.5).
          </span>
        </div>
        <DocPreview order={order} customer={customer} products={products} />
      </div>
    </div>
  )
}
