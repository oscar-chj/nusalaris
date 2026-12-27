// ── Nusalaris core domain types (see docs/SPEC.md §6) ─────────────────────

export type CustomerType = 'normal' | 'government'
export type OrderType = 'sale' | 'catering'
export type Channel = 'kiosk' | 'workshop' | 'event' | 'catering' | 'whatsapp'
export type PaymentMethod = 'qr' | 'transfer' | 'cash'
export type OrderStatus = 'draft' | 'awaiting' | 'partial' | 'paid'
export type ExpenseType = 'utilities' | 'salaries' | 'other'
export type Role = 'owner' | 'staff'
export type ReminderChannel = 'whatsapp' | 'email'

export interface Customer {
  id: string
  name: string
  type: CustomerType
  phone: string
  notes?: string
}

export interface Product {
  id: string
  name: string
  category: string
  price: number // RM
  unit: string
  recipeId?: string
}

export interface CostPoint {
  date: string // ISO
  cost: number // RM per unit
  supplier: string
}

export interface Ingredient {
  id: string
  name: string
  unit: string
  currentCost: number
  costHistory: CostPoint[]
}

export interface PurchaseLine {
  ingredientId: string
  qty: number
  unitCost: number
}

export interface Purchase {
  id: string
  date: string
  supplier: string
  lines: PurchaseLine[]
  receiptImage?: string // placeholder path
  total: number
}

export interface RecipeLine {
  ingredientId: string
  qty: number
}

export interface Recipe {
  id: string
  productId: string
  lines: RecipeLine[]
  yieldsQty: number
}

export interface OrderLine {
  productId: string
  qty: number
  unitPrice: number
}

export interface Payment {
  id: string
  method: PaymentMethod
  amount: number
  date: string
  matchedBy?: 'auto' | 'manual' | 'cash-entry'
}

export type PaymentTerms = 'deposit-balance' | 'gov-end' | 'trust-end' | 'immediate'

export interface Order {
  id: string
  docNo: string // INV-202611-001 etc.
  docType: 'INV' | 'PO' | 'RCP'
  type: OrderType
  channel: Channel
  customerId: string
  date: string
  dueDate?: string
  lines: OrderLine[]
  depositPct?: number // 0.4 = 40%
  terms: PaymentTerms
  status: OrderStatus
  payments: Payment[]
  notes?: string
}

export interface StatementRow {
  id: string
  date: string
  description: string
  amount: number // credit (money in) only in prototype
  matchedOrderId?: string
  status: 'matched' | 'unmatched' | 'ignored'
  confidence?: number // 0..1 from auto-match
}

export interface Expense {
  id: string
  month: string // YYYY-MM
  type: ExpenseType
  amount: number
}

export interface Reminder {
  id: string
  orderId: string
  channel: ReminderChannel
  sentAt: string
  note?: string
}

export interface TeamMember {
  id: string
  name: string
  role: Role
}

export interface AppData {
  customers: Customer[]
  products: Product[]
  ingredients: Ingredient[]
  purchases: Purchase[]
  recipes: Recipe[]
  orders: Order[]
  statementRows: StatementRow[]
  expenses: Expense[]
  reminders: Reminder[]
  team: TeamMember[]
}

export interface MatchSuggestion {
  statementRow: StatementRow
  order: Order
  confidence: number
  reason: string
}
