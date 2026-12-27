// ── Domain logic: pure functions, no React (SPEC §6 last paragraph) ───────
import type { Order, StatementRow, Ingredient, Recipe, MatchSuggestion, AppData } from '../types'

export const RM = (n: number): string =>
  'RM ' + n.toLocaleString('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/** Numeric part only (for hero figures where the currency is a styled prefix). */
export const RMnum = (n: number): string =>
  n.toLocaleString('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export const fmtDate = (iso: string): string =>
  new Date(iso).toLocaleDateString('en-MY', { day: '2-digit', month: 'short', year: 'numeric' })

export const today = (): string => localISO(new Date())

/** Local-time ISO date (avoids UTC month/day shift in non-UTC timezones). */
export function localISO(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Local-time YYYY-MM key. */
export function localMonthKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

export const daysBetween = (a: string, b: string): number =>
  Math.round((new Date(b).getTime() - new Date(a).getTime()) / 86400000)

// ── Orders ────────────────────────────────────────────────────────────────

export const orderTotal = (o: Order): number =>
  o.lines.reduce((s, l) => s + l.qty * l.unitPrice, 0)

export const orderPaid = (o: Order): number =>
  o.payments.reduce((s, p) => s + p.amount, 0)

export const orderOutstanding = (o: Order): number =>
  Math.max(0, orderTotal(o) - orderPaid(o))

export const depositAmount = (o: Order): number =>
  o.depositPct ? orderTotal(o) * o.depositPct : 0

/** Status recompute: reflects payments against terms. */
export function computeStatus(o: Order): Order['status'] {
  const paid = orderPaid(o)
  const total = orderTotal(o)
  if (paid <= 0) return o.status === 'draft' ? 'draft' : 'awaiting'
  if (paid >= total - 0.005) return 'paid'
  return 'partial'
}

export const isOverdue = (o: Order): boolean => {
  if (o.status === 'paid' || !o.dueDate) return false
  return new Date(o.dueDate).getTime() < Date.now()
}

/** Aging buckets for outstanding orders: 0-30, 31-60, 61-90, 90+ days. */
export function agingBucket(o: Order): string {
  if (!o.dueDate) return 'no due date'
  const days = daysBetween(o.dueDate, today())
  if (days <= 30) return '0–30 days'
  if (days <= 60) return '31–60 days'
  if (days <= 90) return '61–90 days'
  return '90+ days'
}

// ── Statement matching (FR-4.2) ───────────────────────────────────────────

/**
 * Auto-match statement credits to open invoices.
 * Exact amount match → high confidence; description containing invoice
 * doc number or customer name boosts confidence.
 */
export function autoMatch(rows: StatementRow[], orders: Order[], customers: { id: string; name: string }[]): MatchSuggestion[] {
  const open = orders.filter((o) => orderOutstanding(o) > 0)
  const suggestions: MatchSuggestion[] = []
  for (const row of rows) {
    if (row.status !== 'unmatched' || row.amount <= 0) continue
    for (const o of open) {
      let confidence = 0
      let reason = ''
      const out = orderOutstanding(o)
      const cust = customers.find((c) => c.id === o.customerId)
      const desc = row.description.toLowerCase()
      if (Math.abs(row.amount - out) < 0.005) {
        confidence = 0.75
        reason = 'exact amount match'
      } else if (Math.abs(row.amount - depositAmount(o)) < 0.005) {
        confidence = 0.7
        reason = 'matches deposit amount'
      } else if (row.amount < out && row.amount > 0) {
        // partial payment — weaker signal, only if name matches
        confidence = 0.3
        reason = 'partial amount'
      } else {
        continue
      }
      if (o.docNo && desc.includes(o.docNo.toLowerCase())) {
        confidence = Math.min(1, confidence + 0.25)
        reason += ' + invoice no. in description'
      }
      if (cust && cust.name.length > 3 && desc.includes(cust.name.toLowerCase().slice(0, 8))) {
        confidence = Math.min(1, confidence + 0.15)
        reason += ' + customer name in description'
      }
      suggestions.push({ statementRow: row, order: o, confidence, reason })
    }
  }
  return suggestions.sort((a, b) => b.confidence - a.confidence)
}

// ── Costing & pricing (FR-5) ──────────────────────────────────────────────

export function recipeCost(recipe: Recipe, ingredients: Ingredient[]): number {
  return recipe.lines.reduce((sum, line) => {
    const ing = ingredients.find((i) => i.id === line.ingredientId)
    return sum + (ing ? ing.currentCost * line.qty : 0)
  }, 0)
}

export function costPerUnit(recipe: Recipe, ingredients: Ingredient[]): number {
  return recipe.yieldsQty > 0 ? recipeCost(recipe, ingredients) / recipe.yieldsQty : 0
}

export function marginPct(price: number, cost: number): number {
  return price > 0 ? (price - cost) / price : 0
}

export function suggestedPrice(cost: number, targetMarginPct: number): number {
  const m = Math.min(0.9, Math.max(0, targetMarginPct))
  return m < 1 ? cost / (1 - m) : cost
}

/** Cheapest supplier across an ingredient's cost history (FR-5.5). */
export function cheapestSupplier(ing: Ingredient): { supplier: string; cost: number } | null {
  if (!ing.costHistory.length) return null
  return ing.costHistory.reduce((best, p) => (p.cost < best.cost ? p : best))
}

// ── Analytics helpers (FR-1) ──────────────────────────────────────────────

export function monthKey(iso: string): string {
  return iso.slice(0, 7)
}

export interface MonthAgg {
  month: string
  income: number
  expenses: number
  profit: number
}

export function monthlyAggregate(data: AppData, months = 12): MonthAgg[] {
  const map = new Map<string, MonthAgg>()
  // last N months keys
  const now = new Date()
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
    const k = localMonthKey(d)
    map.set(k, { month: k, income: 0, expenses: 0, profit: 0 })
  }
  for (const o of data.orders) {
    const k = monthKey(o.date)
    const agg = map.get(k)
    if (agg) agg.income += orderPaid(o)
  }
  for (const e of data.expenses) {
    const agg = map.get(e.month)
    if (agg) agg.expenses += e.amount
  }
  for (const agg of map.values()) agg.profit = agg.income - agg.expenses
  return [...map.values()]
}

export interface ProductPerf {
  productId: string
  name: string
  units: number
  revenue: number
  margin: number // 0..1 actual margin
  trend: 'push' | 'hold' | 'slow'
}

export function productPerformance(data: AppData): ProductPerf[] {
  const byId = new Map<string, { units: number; revenue: number }>()
  for (const o of data.orders) {
    for (const l of o.lines) {
      const cur = byId.get(l.productId) || { units: 0, revenue: 0 }
      cur.units += l.qty
      cur.revenue += l.qty * l.unitPrice
      byId.set(l.productId, cur)
    }
  }
  const perf: ProductPerf[] = []
  for (const p of data.products) {
    const s = byId.get(p.id) || { units: 0, revenue: 0 }
    let cost = 0
    const recipe = data.recipes.find((r) => r.productId === p.id)
    if (recipe) cost = costPerUnit(recipe, data.ingredients)
    // products without a recipe have no known cost — margin unknown, not 100%
    const margin = recipe ? marginPct(p.price, cost) : NaN
    const avgUnits = s.units / 6 // rough per-period baseline for trend flag
    perf.push({
      productId: p.id,
      name: p.name,
      units: s.units,
      revenue: s.revenue,
      margin,
      trend: avgUnits >= 15 ? 'push' : avgUnits >= 6 ? 'hold' : 'slow',
    })
  }
  return perf.sort((a, b) => b.revenue - a.revenue)
}

// ── Doc numbering (FR-2.3) ────────────────────────────────────────────────

export function nextDocNo(docType: Order['docType'], orders: Order[]): string {
  const prefix = `${docType}-${localMonthKey(new Date()).replace('-', '')}-`
  const nums = orders
    .filter((o) => o.docNo.startsWith(prefix))
    .map((o) => parseInt(o.docNo.slice(prefix.length), 10))
    .filter((n) => !isNaN(n))
  const next = (nums.length ? Math.max(...nums) : 0) + 1
  return prefix + String(next).padStart(3, '0')
}

// ── Reminder text generation (FR-3.3) ─────────────────────────────────────

export function whatsappReminderText(o: Order, customerName: string): string {
  const total = orderTotal(o)
  const outstanding = orderOutstanding(o)
  const paid = orderPaid(o)
  const lines = [
    `Assalamualaikum / Good day, ${customerName}! 🙏`,
    ``,
    `Gentle reminder from Kedai Makan Sihat regarding invoice ${o.docNo}:`,
    `• Invoice total: ${RM(total)}`,
    paid > 0 ? `• Received to date: ${RM(paid)}` : null,
    `• Outstanding balance: ${RM(outstanding)}`,
    o.dueDate ? `• Due date: ${fmtDate(o.dueDate)}` : null,
    ``,
    `Payment can be made via bank transfer / DuitNow QR to the Kedai Makan Sihat account.`,
    `Receipt will be issued once payment is received. Terima kasih! 🌺`,
  ]
  return lines.filter((l): l is string => l !== null).join('\n')
}

export function emailReminderSubject(o: Order): string {
  return `Reminder: Outstanding balance for invoice ${o.docNo} — Kedai Makan Sihat`
}

export function emailReminderBody(o: Order, customerName: string): string {
  return whatsappReminderText(o, customerName).replace(/^.*\n\n/, `${customerName},\n\n`)
}

// ── Bank statement CSV parsing (FR-4.1) ───────────────────────────────────

export interface ParsedRow {
  date: string
  description: string
  amount: number
}

/**
 * Parse a pasted/uploaded bank statement (CSV or tab-separated).
 * Tolerant: skips header/blank lines, accepts dd/mm/yyyy or yyyy-mm-dd.
 */
export function parseStatement(text: string): ParsedRow[] {
  const rows: ParsedRow[] = []
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line) continue
    const cells = line.split(/[,;\t]/).map((c) => c.trim().replace(/^"|"$/g, ''))
    if (cells.length < 3) continue
    // find date cell
    const dateCell = cells.find((c) => /^\d{1,2}[/-]\d{1,2}[/-]\d{2,4}$/.test(c) || /^\d{4}-\d{2}-\d{2}$/.test(c))
    if (!dateCell) continue // header or junk line
    const iso = normDate(dateCell)
    if (!iso) continue
    const nums = cells.map((c) => c.replace(/[^\d.\-]/g, '')).filter((c) => c !== '' && !isNaN(Number(c))).map(Number)
    if (!nums.length) continue
    const amount = Math.abs(nums[nums.length - 1])
    const desc = cells.filter((c) => c !== dateCell && !/^\d+[.,\d]*$/.test(c)).join(' ') || 'Bank transfer'
    rows.push({ date: iso, description: desc, amount })
  }
  return rows
}

function normDate(s: string): string | null {
  const m1 = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/)
  if (m1) return `${m1[1]}-${m1[2].padStart(2, '0')}-${m1[3].padStart(2, '0')}`
  const m2 = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/)
  if (m2) {
    let y = m2[3]
    if (y.length === 2) y = '20' + y
    return `${y}-${m2[2].padStart(2, '0')}-${m2[1].padStart(2, '0')}`
  }
  return null
}
