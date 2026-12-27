import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { AppData, Role, Order, Payment } from '../types'
import { seedData } from '../data/seed'
import { computeStatus } from './domain'

const STORAGE_KEY = 'nusalaris-data-v2'

interface StoreCtx {
  data: AppData
  role: Role
  setRole: (r: Role) => void
  /** Update any top-level collection by replacing it. */
  update: <K extends keyof AppData>(key: K, value: AppData[K]) => void
  /** Patch an order in place (recomputes status). */
  patchOrder: (id: string, patch: Partial<Order>) => void
  addPayment: (orderId: string, payment: Omit<Payment, 'id'>) => void
  resetData: () => void
}

const Ctx = createContext<StoreCtx | null>(null)

function load(): AppData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as AppData
      if (parsed && Array.isArray(parsed.orders)) return parsed
    }
  } catch {
    // fall through to seed
  }
  return seedData()
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(load)
  const [role, setRole] = useState<Role>('owner')

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
    } catch {
      // storage full/blocked — prototype continues in-memory
    }
  }, [data])

  const api = useMemo<StoreCtx>(() => ({
    data,
    role,
    setRole,
    update: (key, value) => setData((d) => ({ ...d, [key]: value })),
    patchOrder: (id, patch) =>
      setData((d) => ({
        ...d,
        orders: d.orders.map((o) => (o.id === id ? computeStatusDeep({ ...o, ...patch }) : o)),
      })),
    addPayment: (orderId, payment) =>
      setData((d) => ({
        ...d,
        orders: d.orders.map((o) => {
          if (o.id !== orderId) return o
          const p: Payment = { ...payment, id: `pay-${Date.now()}-${Math.random().toString(36).slice(2, 6)}` }
          return computeStatusDeep({ ...o, payments: [...o.payments, p] })
        }),
      })),
    resetData: () => setData(seedData()),
  }), [data, role])

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>
}

function computeStatusDeep(o: Order): Order {
  return { ...o, status: computeStatus(o) }
}

export function useStore(): StoreCtx {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useStore must be used inside StoreProvider')
  return ctx
}
