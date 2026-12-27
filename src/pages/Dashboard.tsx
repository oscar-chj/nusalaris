// ── FR-1 Dashboard & Analytics ─────────────────────────────────────────────
import { useMemo } from 'react'
import { PageHead } from '../App'
import { useStore } from '../lib/store'
import type { Channel, ExpenseType, PaymentMethod } from '../types'
import {
  RM, monthKey, monthlyAggregate, productPerformance, orderOutstanding, agingBucket,
} from '../lib/domain'
import {
  LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer, Legend,
} from 'recharts'

const METHOD_LABEL: Record<PaymentMethod, string> = { qr: 'DuitNow QR', transfer: 'Bank transfer', cash: 'Cash' }
const CHANNEL_LABEL: Record<Channel, string> = {
  kiosk: 'the local council kiosk', workshop: 'Workshop', event: 'Events/booths', catering: 'Catering', whatsapp: 'WhatsApp',
}
const EXPENSE_LABEL: Record<ExpenseType, string> = { utilities: 'Utilities', salaries: 'Salaries', other: 'Other' }
const AGING_BUCKETS = ['0–30 days', '31–60 days', '61–90 days', '90+ days']

const TREND_BADGE = {
  push: { cls: 'ok', text: 'Push more' },
  hold: { cls: 'muted', text: 'Hold' },
  slow: { cls: 'warn', text: 'Slow down' },
} as const

const monthLabel = (key: string): string =>
  new Date(key + '-01').toLocaleString('en-MY', { month: 'short' })

/** Simple horizontal bar row (styled divs — keeps breakdown cards light). */
function BarRow({ label, value, max, color }: { label: string; value: number; max: number; color: string }) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0
  return (
    <div style={{ marginBottom: 10 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginBottom: 3 }}>
        <span>{label}</span>
        <span className="muted" style={{ fontVariantNumeric: 'tabular-nums' }}>{RM(value)} · {pct}%</span>
      </div>
      <div style={{ background: 'var(--paper)', border: '1px solid var(--line)', borderRadius: 5, height: 10 }}>
        <div style={{ width: pct + '%', height: '100%', borderRadius: 4, background: color }} />
      </div>
    </div>
  )
}

export default function Dashboard({ toast }: { toast: (msg: string) => void }) {
  const { data } = useStore()

  const analytics = useMemo(() => {
    const thisMonth = monthKey(new Date().toISOString())

    // Income = payments actually received this month (by payment date).
    let income = 0
    for (const o of data.orders) {
      for (const p of o.payments) {
        if (monthKey(p.date) === thisMonth) income += p.amount
      }
    }

    const monthExpenses = data.expenses.filter((e) => e.month === thisMonth)
    const expenseByType: Record<ExpenseType, number> = { utilities: 0, salaries: 0, other: 0 }
    for (const e of monthExpenses) expenseByType[e.type] += e.amount
    const expenses = monthExpenses.reduce((s, e) => s + e.amount, 0)
    const profit = income - expenses

    // Total outstanding across all orders.
    const outstandingOrders = data.orders.filter((o) => orderOutstanding(o) > 0.005)
    const outstandingTotal = outstandingOrders.reduce((s, o) => s + orderOutstanding(o), 0)

    // Aging buckets (FR-1.6).
    const aging: { bucket: string; count: number; amount: number }[] = AGING_BUCKETS.map((bucket) => ({ bucket, count: 0, amount: 0 }))
    const noDue = { count: 0, amount: 0 }
    for (const o of outstandingOrders) {
      const b = agingBucket(o)
      const row = aging.find((a) => a.bucket === b)
      if (row) { row.count++; row.amount += orderOutstanding(o) } else { noDue.count++; noDue.amount += orderOutstanding(o) }
    }

    // 12-month trend (FR-1.3).
    const trend = monthlyAggregate(data, 12).map((m) => ({
      label: monthLabel(m.month),
      income: Math.round(m.income * 100) / 100,
      expenses: Math.round(m.expenses * 100) / 100,
      profit: Math.round(m.profit * 100) / 100,
    }))

    // Payment-method breakdown: all money received, by method (FR-1.5).
    const byMethod: Record<PaymentMethod, number> = { qr: 0, transfer: 0, cash: 0 }
    for (const o of data.orders) {
      for (const p of o.payments) byMethod[p.method] += p.amount
    }

    // Channel breakdown: sales value by channel (FR-1.5).
    const byChannel: Record<Channel, number> = { kiosk: 0, workshop: 0, event: 0, catering: 0, whatsapp: 0 }
    for (const o of data.orders) {
      byChannel[o.channel] += o.lines.reduce((s, l) => s + l.qty * l.unitPrice, 0)
    }

    return {
      thisMonth, income, expenses, profit, expenseByType,
      outstandingOrders, outstandingTotal, aging, noDue,
      trend, byMethod, byChannel,
      products: productPerformance(data),
    }
  }, [data])

  // ── Team pay capacity (FR-1.2) — the client's own definition of success ──
  const salaries = analytics.expenseByType.salaries
  const afterSalaries = analytics.profit - salaries
  const canPay = afterSalaries >= 0

  const monthName = new Date().toLocaleString('en-MY', { month: 'long', year: 'numeric' })
  const methodMax = Math.max(...Object.values(analytics.byMethod), 1)
  const channelMax = Math.max(...Object.values(analytics.byChannel), 1)

  return (
    <div>
      <PageHead title="Dashboard" sub={`${monthName} — every sale, every payment, every sen of profit, at a glance.`} />

      {/* FR-1.1 KPI tiles */}
      <div className="grid cols-4 mb">
        <div className="card kpi ok">
          <span className="k-label">Income this month</span>
          <span className="k-value">{RM(analytics.income)}</span>
          <span className="k-note">Payments received in {monthLabel(analytics.thisMonth)}</span>
        </div>
        <div className="card kpi warn">
          <span className="k-label">Expenses this month</span>
          <span className="k-value">{RM(analytics.expenses)}</span>
          <span className="k-note">Utilities {RM(analytics.expenseByType.utilities)} · Salaries {RM(analytics.expenseByType.salaries)}</span>
        </div>
        <div className={`card kpi ${analytics.profit >= 0 ? 'ok' : 'bad'}`}>
          <span className="k-label">Profit this month</span>
          <span className="k-value">{RM(analytics.profit)}</span>
          <span className="k-note">Income − expenses (incl. other {RM(analytics.expenseByType.other)})</span>
        </div>
        <div className="card kpi bad">
          <span className="k-label">Outstanding (all time)</span>
          <span className="k-value">{RM(analytics.outstandingTotal)}</span>
          <span className="k-note">{analytics.outstandingOrders.length} invoice{analytics.outstandingOrders.length === 1 ? '' : 's'} not fully paid</span>
        </div>
      </div>

      {/* FR-1.2 Team pay capacity */}
      <div className="card mb" style={{ borderLeft: `4px solid ${canPay ? 'var(--ok)' : afterSalaries >= -salaries ? 'var(--warn)' : 'var(--bad)'}` }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <span className={`badge ${canPay ? 'ok' : afterSalaries >= -salaries ? 'warn' : 'bad'}`} style={{ fontSize: 13 }}>
            {canPay ? '✅ Can pay the team this month' : '⚠️ Cannot fully pay the team this month'}
          </span>
          <strong style={{ fontSize: 16 }}>
            {canPay
              ? `RM ${Math.abs(afterSalaries).toLocaleString('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} left after salaries`
              : `Short of RM ${Math.abs(afterSalaries).toLocaleString('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} after salaries`}
          </strong>
        </div>
        <p className="muted" style={{ margin: '8px 0 0', fontSize: 13 }}>
          Profit this month ({RM(analytics.profit)}) vs salary commitment ({RM(salaries)}).
          In slow months Madam tops up staff wages from personal funds — this indicator shows when that's needed before month-end, not after.
        </p>
      </div>

      {/* FR-1.3 12-month trend */}
      <div className="card mb">
        <h3 className="section-title">Income, expenses & profit — last 12 months</h3>
        <div style={{ width: '100%', height: 280 }}>
          <ResponsiveContainer>
            <LineChart data={analytics.trend} margin={{ top: 6, right: 18, bottom: 0, left: 6 }}>
              <CartesianGrid stroke="#e8e2d9" strokeDasharray="3 3" />
              <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#5c554e' }} />
              <YAxis tick={{ fontSize: 12, fill: '#5c554e' }} tickFormatter={(v: number) => (v >= 1000 ? (v / 1000) + 'k' : String(v))} width={44} />
              <Tooltip formatter={(value) => RM(Number(value))} />
              <Legend wrapperStyle={{ fontSize: 12.5 }} />
              <Line type="monotone" dataKey="income" name="Income" stroke="#2e7d32" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="expenses" name="Expenses" stroke="#b26a00" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="profit" name="Profit" stroke="#b3382c" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* FR-1.4 Product performance */}
      <div className="card mb">
        <h3 className="section-title">Product performance</h3>
        <p className="muted" style={{ margin: '0 0 10px', fontSize: 12.5 }}>
          "At least I can slow down the product that's not doing well and the product I'm seeing doing well I can push much more." — click a row for detail.
        </p>
        <table className="tbl">
          <thead>
            <tr>
              <th>Product</th>
              <th className="num">Units sold</th>
              <th className="num">Revenue</th>
              <th className="num">Margin</th>
              <th>Trend</th>
            </tr>
          </thead>
          <tbody>
            {analytics.products.map((p) => {
              const badge = TREND_BADGE[p.trend]
              return (
                <tr
                  key={p.productId}
                  style={{ cursor: 'pointer' }}
                  onClick={() =>
                    toast(`${p.name}: ${p.units} units · ${RM(p.revenue)} revenue · ${isNaN(p.margin) ? 'no recipe — margin unknown' : (p.margin * 100).toFixed(0) + '% margin'} — ${badge.text.toLowerCase()}`)
                  }
                >
                  <td>{p.name}</td>
                  <td className="num">{p.units}</td>
                  <td className="num">{RM(p.revenue)}</td>
                  <td className="num">{isNaN(p.margin) ? <span className="muted">— no recipe</span> : (p.margin * 100).toFixed(0) + '%'}</td>
                  <td><span className={`badge ${badge.cls}`}>{badge.text}</span></td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {/* FR-1.5 breakdowns */}
      <div className="grid cols-2 mb">
        <div className="card">
          <h3 className="section-title">Money in — by payment method</h3>
          {(Object.keys(METHOD_LABEL) as PaymentMethod[]).map((m) => (
            <BarRow key={m} label={METHOD_LABEL[m]} value={analytics.byMethod[m]} max={methodMax} color="var(--info)" />
          ))}
        </div>
        <div className="card">
          <h3 className="section-title">Sales value — by channel</h3>
          {(Object.keys(CHANNEL_LABEL) as Channel[]).map((c) => (
            <BarRow key={c} label={CHANNEL_LABEL[c]} value={analytics.byChannel[c]} max={channelMax} color="var(--red)" />
          ))}
        </div>
      </div>

      {/* FR-1.6 Outstanding summary + expense detail */}
      <div className="grid cols-2">
        <div className="card">
          <h3 className="section-title">Outstanding payments</h3>
          <div style={{ display: 'flex', gap: 24, marginBottom: 12 }}>
            <div className="kpi bad">
              <span className="k-label">Invoices</span>
              <span className="k-value" style={{ fontSize: 20 }}>{analytics.outstandingOrders.length}</span>
            </div>
            <div className="kpi bad">
              <span className="k-label">Total due</span>
              <span className="k-value" style={{ fontSize: 20 }}>{RM(analytics.outstandingTotal)}</span>
            </div>
          </div>
          <table className="tbl">
            <thead>
              <tr><th>Age of debt</th><th className="num">Invoices</th><th className="num">Amount</th></tr>
            </thead>
            <tbody>
              {analytics.aging.map((a) => (
                <tr key={a.bucket}>
                  <td>{a.bucket}</td>
                  <td className="num">{a.count}</td>
                  <td className="num">{RM(a.amount)}</td>
                </tr>
              ))}
              {analytics.noDue.count > 0 && (
                <tr>
                  <td>No due date</td>
                  <td className="num">{analytics.noDue.count}</td>
                  <td className="num">{RM(analytics.noDue.amount)}</td>
                </tr>
              )}
            </tbody>
          </table>
          <p className="muted" style={{ margin: '10px 0 0', fontSize: 12.5 }}>
            Government invoices typically run 1–2 months late — see the Outstanding page for reminders.
          </p>
        </div>

        <div className="card">
          <h3 className="section-title">This month's expenses</h3>
          {(Object.keys(EXPENSE_LABEL) as ExpenseType[]).map((t) => (
            <BarRow key={t} label={EXPENSE_LABEL[t]} value={analytics.expenseByType[t]} max={Math.max(analytics.expenses, 1)} color="var(--warn)" />
          ))}
          <p className="muted" style={{ margin: '6px 0 0', fontSize: 12.5 }}>
            Utilities cover the kiosk &amp; workshop; salaries are the production team's fixed monthly commitment.
          </p>
        </div>
      </div>
    </div>
  )
}
