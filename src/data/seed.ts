// ── Seed data: realistic sample data standing in for all external ────────
// integrations (bank feed, WhatsApp, other teams' systems). SPEC §3.
import type { AppData, Order, StatementRow } from '../types'

// Anchor "today" to the seed generation date so aging/due dates stay sensible.
const NOW = new Date()
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const daysAgo = (n: number) => iso(new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate() - n))
const daysAhead = (n: number) => iso(new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate() + n))
const monthKey = (n: number) => {
  const d = new Date(NOW.getFullYear(), NOW.getMonth() - n, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

const customers = [
  { id: 'c1', name: 'Walk-in (Kiosk)', type: 'normal' as const, phone: '-', notes: 'Daily customers, pay immediately' },
  { id: 'c2', name: 'Jabatan Perkhidmatan A', type: 'government' as const, phone: '03-8XXX-XXXX', notes: 'Single contact person — the department contact. Pays at end of programme, typically 1–2 months late.' },
  { id: 'c3', name: 'Sekolah Kebangsaan A A', type: 'government' as const, phone: '03-XXXX-XXXX', notes: 'Canteen catering, term programmes' },
  { id: 'c4', name: 'Puan Siti (regular)', type: 'normal' as const, phone: '012-3456789', notes: 'Weekly kuih orders via WhatsApp' },
  { id: 'c5', name: 'Persatuan Penduduk A A', type: 'normal' as const, phone: '019-8765432', notes: 'Community event catering' },
  { id: 'c6', name: 'En. Lim (corporate)', type: 'normal' as const, phone: '013-2468101', notes: 'Office party catering' },
]

const products = [
  { id: 'p1', name: 'Kuih Lapis', category: 'Kuih', price: 5, unit: 'pack', recipeId: 'r1' },
  { id: 'p2', name: 'Kuih Kapit (love letters)', category: 'Kuih', price: 8, unit: 'jar', recipeId: 'r2' },
  { id: 'p3', name: 'Nasi Lemak (classic)', category: 'Food', price: 5, unit: 'packet', recipeId: 'r3' },
  { id: 'p4', name: 'Nasi Lemak (ayam)', category: 'Food', price: 7, unit: 'packet', recipeId: 'r4' },
  { id: 'p5', name: 'Cookies Chocolate Chip', category: 'Cookies', price: 12, unit: 'tin', recipeId: 'r5' },
  { id: 'p6', name: 'Maruko snack box', category: 'Cookies', price: 28, unit: 'box', recipeId: 'r6' },
  { id: 'p7', name: 'Catering Set A (20 pax)', category: 'Catering', price: 350, unit: 'set' },
  { id: 'p8', name: 'Catering Set B (50 pax)', category: 'Catering', price: 800, unit: 'set' },
]

const ingredients = [
  { id: 'i1', name: 'Rice (beras)', unit: 'kg', currentCost: 3.2, costHistory: [
    { date: '2026-08-02', cost: 2.9, supplier: 'Mill A' },
    { date: '2026-10-05', cost: 3.05, supplier: 'Mill A' },
    { date: '2026-12-01', cost: 3.2, supplier: 'Wholesaler B' },
  ] },
  { id: 'i2', name: 'Coconut milk (santan)', unit: 'L', currentCost: 7.5, costHistory: [
    { date: '2026-09-10', cost: 8.0, supplier: 'Wet Market A A' },
    { date: '2026-12-01', cost: 7.5, supplier: 'Wet Market A A' },
  ] },
  { id: 'i3', name: 'Flour (tepung gandum)', unit: 'kg', currentCost: 2.4, costHistory: [
    { date: '2026-08-15', cost: 2.2, supplier: 'Grocer C' },
    { date: '2026-11-20', cost: 2.4, supplier: 'Wholesaler B' },
  ] },
  { id: 'i4', name: 'Eggs', unit: 'tray (30)', currentCost: 13.5, costHistory: [
    { date: '2026-09-01', cost: 12.8, supplier: 'Farm D' },
    { date: '2026-12-05', cost: 13.5, supplier: 'Farm D' },
  ] },
  { id: 'i5', name: 'Sugar', unit: 'kg', currentCost: 2.85, costHistory: [
    { date: '2026-08-15', cost: 2.6, supplier: 'Grocer C' },
    { date: '2026-11-20', cost: 2.85, supplier: 'Grocer C' },
  ] },
  { id: 'i6', name: 'Butter', unit: 'kg', currentCost: 22.0, costHistory: [
    { date: '2026-07-30', cost: 20.5, supplier: 'Wholesaler B' },
    { date: '2026-11-20', cost: 22.0, supplier: 'Wholesaler B' },
  ] },
  { id: 'i7', name: 'Chocolate chips', unit: 'kg', currentCost: 18.5, costHistory: [
    { date: '2026-08-15', cost: 17.9, supplier: 'Baking Supplier E' },
    { date: '2026-12-01', cost: 18.5, supplier: 'Baking Supplier E' },
  ] },
  { id: 'i8', name: 'Chicken (ayam)', unit: 'kg', currentCost: 10.5, costHistory: [
    { date: '2026-09-15', cost: 9.9, supplier: 'Wet Market A A' },
    { date: '2026-12-08', cost: 10.5, supplier: 'Wet Market A A' },
  ] },
  { id: 'i9', name: 'Pandan leaves', unit: 'bundle', currentCost: 2.0, costHistory: [
    { date: '2026-09-10', cost: 1.8, supplier: 'Wet Market A A' },
    { date: '2026-12-01', cost: 2.0, supplier: 'Wet Market A A' },
  ] },
  { id: 'i10', name: 'Sambal paste base', unit: 'kg', currentCost: 12.0, costHistory: [
    { date: '2026-09-15', cost: 11.5, supplier: 'Own production' },
    { date: '2026-12-08', cost: 12.0, supplier: 'Own production' },
  ] },
]

const recipes = [
  { id: 'r1', productId: 'p1', yieldsQty: 10, lines: [ { ingredientId: 'i3', qty: 1 }, { ingredientId: 'i5', qty: 0.5 }, { ingredientId: 'i2', qty: 0.5 }, { ingredientId: 'i9', qty: 0.2 } ] },
  { id: 'r2', productId: 'p2', yieldsQty: 12, lines: [ { ingredientId: 'i3', qty: 1.5 }, { ingredientId: 'i4', qty: 0.5 }, { ingredientId: 'i5', qty: 0.4 }, { ingredientId: 'i6', qty: 0.3 } ] },
  { id: 'r3', productId: 'p3', yieldsQty: 10, lines: [ { ingredientId: 'i1', qty: 1.5 }, { ingredientId: 'i2', qty: 0.5 }, { ingredientId: 'i10', qty: 0.3 }, { ingredientId: 'i9', qty: 0.2 } ] },
  { id: 'r4', productId: 'p4', yieldsQty: 10, lines: [ { ingredientId: 'i1', qty: 1.5 }, { ingredientId: 'i2', qty: 0.5 }, { ingredientId: 'i10', qty: 0.3 }, { ingredientId: 'i8', qty: 1 } ] },
  { id: 'r5', productId: 'p5', yieldsQty: 8, lines: [ { ingredientId: 'i3', qty: 1 }, { ingredientId: 'i6', qty: 0.5 }, { ingredientId: 'i7', qty: 0.4 }, { ingredientId: 'i4', qty: 0.4 }, { ingredientId: 'i5', qty: 0.3 } ] },
  { id: 'r6', productId: 'p6', yieldsQty: 5, lines: [ { ingredientId: 'i3', qty: 2 }, { ingredientId: 'i6', qty: 1 }, { ingredientId: 'i7', qty: 0.8 }, { ingredientId: 'i4', qty: 1 }, { ingredientId: 'i5', qty: 0.5 } ] },
]

const purchases = [
  { id: 'pur1', date: daysAgo(26), supplier: 'Wet Market A A', lines: [ { ingredientId: 'i2', qty: 10, unitCost: 7.5 }, { ingredientId: 'i8', qty: 8, unitCost: 10.5 }, { ingredientId: 'i9', qty: 6, unitCost: 2.0 } ], receiptImage: undefined, total: 10 * 7.5 + 8 * 10.5 + 6 * 2.0 },
  { id: 'pur2', date: daysAgo(20), supplier: 'Wholesaler B', lines: [ { ingredientId: 'i1', qty: 50, unitCost: 3.2 }, { ingredientId: 'i3', qty: 25, unitCost: 2.4 }, { ingredientId: 'i5', qty: 20, unitCost: 2.85 } ], receiptImage: undefined, total: 50 * 3.2 + 25 * 2.4 + 20 * 2.85 },
  { id: 'pur3', date: daysAgo(12), supplier: 'Baking Supplier E', lines: [ { ingredientId: 'i6', qty: 10, unitCost: 22.0 }, { ingredientId: 'i7', qty: 6, unitCost: 18.5 } ], receiptImage: undefined, total: 10 * 22.0 + 6 * 18.5 },
  { id: 'pur4', date: daysAgo(5), supplier: 'Farm D', lines: [ { ingredientId: 'i4', qty: 20, unitCost: 13.5 } ], receiptImage: undefined, total: 20 * 13.5 },
  { id: 'pur5', date: daysAgo(2), supplier: 'Own production', lines: [ { ingredientId: 'i10', qty: 10, unitCost: 12.0 } ], receiptImage: undefined, total: 120 },
]

// Orders: mix of paid kiosk sales, catering with deposits, and overdue gov invoices.
function order(o: Partial<Order> & Pick<Order, 'id' | 'docNo' | 'date' | 'customerId' | 'lines' | 'terms' | 'status' | 'channel' | 'type' | 'docType'>): Order {
  return { payments: [], notes: '', ...o }
}

const orders: Order[] = [
  // Recent kiosk/workshop sales (paid instantly, cash/qr)
  ...Array.from({ length: 18 }, (_, k) => {
    const day = daysAgo(k % 20)
    const n = 40 + k
    const lines = [
      { productId: k % 3 === 0 ? 'p3' : 'p1', qty: 2 + (k % 4), unitPrice: k % 3 === 0 ? 5 : 5 },
      { productId: k % 4 === 0 ? 'p5' : 'p2', qty: 1 + (k % 2), unitPrice: k % 4 === 0 ? 12 : 8 },
    ]
    const total = lines.reduce((s, l) => s + l.qty * l.unitPrice, 0)
    return order({
      id: `o${n}`, docNo: `RCP-202612-${String(40 + k).padStart(3, '0')}`, docType: 'RCP',
      type: 'sale', channel: k % 5 === 0 ? 'workshop' : k % 7 === 0 ? 'event' : 'kiosk',
      customerId: 'c1', date: day, terms: 'immediate', status: 'paid',
      lines,
      payments: [{ id: `pay${n}`, method: k % 3 === 0 ? 'cash' : k % 3 === 1 ? 'qr' : 'transfer', amount: total, date: day, matchedBy: 'cash-entry' }],
    })
  }),
  // Catering — partially paid (deposit received)
  order({
    id: 'o101', docNo: 'INV-202612-001', docType: 'INV', type: 'catering', channel: 'catering',
    customerId: 'c5', date: daysAgo(15), dueDate: daysAhead(3),
    terms: 'deposit-balance', depositPct: 0.5, status: 'partial',
    lines: [{ productId: 'p7', qty: 3, unitPrice: 350 }, { productId: 'p1', qty: 10, unitPrice: 5 }],
    payments: [{ id: 'pay101', method: 'transfer', amount: 525, date: daysAgo(14), matchedBy: 'manual' }],
    notes: 'Community event at Persatuan Penduduk A hall. Deposit 50% received.',
  }),
  // Catering — awaiting deposit (trust basis)
  order({
    id: 'o102', docNo: 'INV-202612-002', docType: 'INV', type: 'catering', channel: 'catering',
    customerId: 'c6', date: daysAgo(10), dueDate: daysAhead(12),
    terms: 'trust-end', status: 'awaiting',
    lines: [{ productId: 'p8', qty: 1, unitPrice: 800 }],
    notes: 'Corporate office party — no deposit, trust basis, balance after event.',
  }),
  // Government — overdue (typical 1-2 month delay)
  order({
    id: 'o103', docNo: 'INV-202611-004', docType: 'INV', type: 'catering', channel: 'catering',
    customerId: 'c2', date: daysAgo(55), dueDate: daysAgo(25),
    terms: 'gov-end', status: 'partial', depositPct: 0.4,
    lines: [{ productId: 'p8', qty: 2, unitPrice: 800 }, { productId: 'p6', qty: 5, unitPrice: 28 }],
    payments: [{ id: 'pay103', method: 'transfer', amount: 640, date: daysAgo(50), matchedBy: 'manual' }],
    notes: 'JKM programme catering. Deposit 40%. Balance overdue ~25 days (gov typically delays 1–2 months).',
  }),
  // Government school — fully overdue, nothing paid
  order({
    id: 'o104', docNo: 'INV-202611-005', docType: 'INV', type: 'catering', channel: 'catering',
    customerId: 'c3', date: daysAgo(40), dueDate: daysAgo(10),
    terms: 'gov-end', status: 'awaiting',
    lines: [{ productId: 'p7', qty: 4, unitPrice: 350 }],
    notes: 'SK District A canteen programme. Payment at end of programme, now 10 days overdue.',
  }),
  // Regular WhatsApp customer — small outstanding
  order({
    id: 'o105', docNo: 'INV-202612-003', docType: 'INV', type: 'sale', channel: 'whatsapp',
    customerId: 'c4', date: daysAgo(7), dueDate: daysAgo(2),
    terms: 'immediate', status: 'awaiting',
    lines: [{ productId: 'p5', qty: 3, unitPrice: 12 }, { productId: 'p2', qty: 2, unitPrice: 8 }],
    notes: 'Weekly order via WhatsApp — Madam forgot to follow up (the "lupa" case).',
  }),
  // Old fully-paid catering (history for charts)
  ...[3, 4, 5, 6, 7, 8].map((m, idx) => {
    const d = new Date(NOW.getFullYear(), NOW.getMonth() - m, 10 + idx)
    const total = 900 + idx * 220
    return order({
      id: `o2${idx}`, docNo: `INV-${monthKey(m).replace('-', '')}-00${idx + 1}`, docType: 'INV',
      type: 'catering', channel: 'catering', customerId: idx % 2 === 0 ? 'c2' : 'c6',
      date: iso(d), dueDate: iso(new Date(d.getTime() + 30 * 86400000)),
      terms: 'deposit-balance', depositPct: 0.5, status: 'paid',
      lines: [{ productId: idx % 2 === 0 ? 'p8' : 'p7', qty: 1 + (idx % 2), unitPrice: idx % 2 === 0 ? 800 : 350 }],
      payments: [
        { id: `payd${idx}`, method: 'transfer', amount: total * 0.5, date: iso(d), matchedBy: 'auto' },
        { id: `payb${idx}`, method: 'transfer', amount: total * 0.5, date: iso(new Date(d.getTime() + 35 * 86400000)), matchedBy: 'auto' },
      ],
    })
  }),
]

const expenses = [
  ...[1, 2, 3, 4, 5, 6].flatMap((m) => [
    { id: `e-u${m}`, month: monthKey(m), type: 'utilities' as const, amount: 180 + (m % 3) * 25 },
    { id: `e-s${m}`, month: monthKey(m), type: 'salaries' as const, amount: 1200 },
    { id: `e-o${m}`, month: monthKey(m), type: 'other' as const, amount: 90 + m * 10 },
  ]),
  { id: 'e-u0', month: monthKey(0), type: 'utilities' as const, amount: 175 },
  { id: 'e-s0', month: monthKey(0), type: 'salaries' as const, amount: 1200 },
  { id: 'e-o0', month: monthKey(0), type: 'other' as const, amount: 110 },
]

const reminders = [
  { id: 'rem1', orderId: 'o103', channel: 'whatsapp' as const, sentAt: daysAgo(12), note: 'First follow-up to the department contact (JKM).' },
  { id: 'rem2', orderId: 'o103', channel: 'email' as const, sentAt: daysAgo(5), note: 'Second reminder after 1 week.' },
  { id: 'rem3', orderId: 'o104', channel: 'whatsapp' as const, sentAt: daysAgo(9), note: 'Reminder to school admin.' },
]

// Statement rows: Bank A-style credits for the current month, mostly matched,
// leaving a few for the demo of the auto-match engine.
const stmtBase: Array<[string, string, number]> = [
  [daysAgo(14), 'IBG CR TUITION TRANSFER PERSATUAN PENDUDUK A', 525],
  [daysAgo(9), 'IBG CR SALARY CREDIT JABATAN PERKHIDMATAN A', 640],
  [daysAgo(6), 'FPX LIM WEI MING INVESTMENT', 467.5],
  [daysAgo(5), 'DUITNOW QR Kedai Makan Sihat KIOSK DAILY SETTLEMENT', 213.4],
  [daysAgo(4), 'DUITNOW TRANSFER SITI BINTI AHMAD', 44],
  [daysAgo(3), 'IBG CR PURCHASE ORDER SEKOLAH KEBANGSAAN A', 1400],
  [daysAgo(2), 'DUITNOW QR Kedai Makan Sihat KIOSK DAILY SETTLEMENT', 189.6],
  [daysAgo(1), 'IBG CR SALARY CREDIT LIM ENTERPRISE', 800],
]

const statementRows: StatementRow[] = stmtBase.map(([date, description, amount], i) => ({
  id: `s${i + 1}`,
  date,
  description,
  amount,
  matchedOrderId: i === 0 ? 'o101' : i === 1 ? 'o103' : undefined,
  status: i === 0 || i === 1 ? 'matched' : 'unmatched',
  confidence: i === 0 || i === 1 ? 0.9 : undefined,
}))

const team = [
  { id: 't1', name: 'the Owner', role: 'owner' as const },
  { id: 't2', name: 'Staff A (production)', role: 'staff' as const },
  { id: 't3', name: 'Staff B (production)', role: 'staff' as const },
]

export function seedData(): AppData {
  return {
    customers, products, ingredients, purchases, recipes,
    orders: orders.map((o) => ({ ...o })), statementRows, expenses, reminders, team,
  }
}
