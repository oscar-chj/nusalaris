// FR-5 — Ingredients, costing & pricing (SPEC §4 FR-5, §6 data model)
// Client: "from there I can at least know the basic of each ingredients that I
// purchase and I can compare... from there I can cater how much I can sell
// this product and how much is my keuntungan (profit)."
import { Fragment, useState } from 'react'
import { PageHead } from '../App'
import { useStore } from '../lib/store'
import type { Ingredient, Purchase, PurchaseLine } from '../types'
import {
  RM, fmtDate, today, recipeCost, costPerUnit, marginPct, suggestedPrice, cheapestSupplier,
} from '../lib/domain'

interface FormLine {
  ingredientId: string
  qty: string
  unitCost: string
}

const pct = (n: number): string => `${Math.round(n * 100)}%`

/** Cost history sorted chronologically (seed is already sorted; be safe). */
function history(ing: Ingredient) {
  return [...ing.costHistory].sort((a, b) => a.date.localeCompare(b.date))
}

function trendOf(ing: Ingredient): { dir: 'up' | 'down'; pct: number } | null {
  const h = history(ing)
  if (h.length < 2) return null
  const prev = h[h.length - 2].cost
  const last = h[h.length - 1].cost
  if (prev <= 0 || Math.abs(last - prev) < 0.005) return null
  return { dir: last > prev ? 'up' : 'down', pct: (last - prev) / prev }
}

/** Round up to the nearest sensible RM 0.50. */
const roundTo50 = (n: number): number => Math.ceil(n * 2) / 2

function marginBadge(m: number) {
  const cls = m >= 0.4 ? 'ok' : m >= 0.25 ? 'warn' : 'bad'
  const label = m >= 0.4 ? 'ok' : m >= 0.25 ? 'watch' : 'thin'
  return <span className={`badge ${cls}`}>{label} · {pct(m)}</span>
}

export default function Costing({ toast }: { toast: (msg: string) => void }) {
  const { data, role, update } = useStore()
  const isOwner = role === 'owner'

  // ── Ingredient compare expansion ──
  const [expand, setExpand] = useState<string | null>(null)

  // ── Record-purchase form (owner) ──
  const [supplier, setSupplier] = useState('')
  const [date, setDate] = useState(today())
  const [lines, setLines] = useState<FormLine[]>([{ ingredientId: '', qty: '', unitCost: '' }])
  const [receipt, setReceipt] = useState(false)

  // ── Target margin for what-if suggested prices ──
  const [target, setTarget] = useState<number>(45)

  // ── Pricing helper ──
  const withRecipe = data.products.filter(
    (p) => data.recipes.some((r) => r.id === p.recipeId || r.productId === p.id),
  )
  const [helperProduct, setHelperProduct] = useState<string>(withRecipe[0]?.id ?? '')
  const [helperMargin, setHelperMargin] = useState<number>(45)

  const ingName = (id: string): string => data.ingredients.find((i) => i.id === id)?.name ?? '?'

  const setLine = (i: number, patch: Partial<FormLine>) =>
    setLines((ls) => ls.map((l, k) => (k === i ? { ...l, ...patch } : l)))

  function savePurchase() {
    const parsed: PurchaseLine[] = lines
      .map((l) => ({ ingredientId: l.ingredientId, qty: Number(l.qty), unitCost: Number(l.unitCost) }))
      .filter((l) => l.ingredientId !== '' && l.qty > 0 && l.unitCost > 0 && !isNaN(l.qty) && !isNaN(l.unitCost))
    if (!supplier.trim()) { toast('Please enter the supplier name.'); return }
    if (!date) { toast('Please enter the purchase date.'); return }
    if (!parsed.length) { toast('Add at least one line with an ingredient, quantity and unit cost.'); return }
    const total = parsed.reduce((s, l) => s + l.qty * l.unitCost, 0)
    const pur: Purchase = {
      id: `pur-${Date.now()}`,
      date,
      supplier: supplier.trim(),
      lines: parsed,
      receiptImage: receipt ? 'receipt-placeholder' : undefined,
      total,
    }
    // FR-5.2: purchase updates each ingredient's cost history + current cost.
    const ingredients = data.ingredients.map((ing) => {
      const line = parsed.find((l) => l.ingredientId === ing.id)
      if (!line) return ing
      return {
        ...ing,
        currentCost: line.unitCost,
        costHistory: [...ing.costHistory, { date, cost: line.unitCost, supplier: supplier.trim() }],
      }
    })
    update('purchases', [...data.purchases, pur])
    update('ingredients', ingredients)
    setSupplier('')
    setDate(today())
    setLines([{ ingredientId: '', qty: '', unitCost: '' }])
    setReceipt(false)
    toast(`Purchase recorded — ${RM(total)} from ${pur.supplier}. Cost history updated.`)
  }

  const purchasesDesc = [...data.purchases].sort((a, b) => b.date.localeCompare(a.date))

  const recipesRows = data.products
    .map((p) => ({
      product: p,
      recipe: data.recipes.find((r) => r.id === p.recipeId || r.productId === p.id),
    }))
    .filter((r) => r.recipe)

  const helper = withRecipe.find((p) => p.id === helperProduct) ?? withRecipe[0]
  const helperRecipe = helper ? data.recipes.find((r) => r.id === helper.recipeId || r.productId === helper.id) : undefined
  const helperCost = helper && helperRecipe ? costPerUnit(helperRecipe, data.ingredients) : 0
  const helperCurrentMargin = helper ? marginPct(helper.price, helperCost) : 0
  const helperSuggested = roundTo50(suggestedPrice(helperCost, helperMargin / 100))

  return (
    <>
      <PageHead
        title="Costing & Pricing"
        sub="Know the cost of every ingredient, every recipe, and what your keuntungan (profit) really is."
      >
        {!isOwner && <span className="badge muted">Staff · view only</span>}
      </PageHead>

      {/* ── FR-5.1 / FR-5.5: ingredient catalog with comparison ── */}
      <div className="card mb">
        <h2 className="section-title">Ingredients — current cost &amp; supplier comparison</h2>
        <table className="tbl">
          <thead>
            <tr>
              <th>Ingredient</th>
              <th>Unit</th>
              <th className="num">Current cost</th>
              <th>Latest supplier</th>
              <th>Trend vs. previous</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {data.ingredients.map((ing) => {
              const h = history(ing)
              const latest = h[h.length - 1]
              const t = trendOf(ing)
              const cheap = cheapestSupplier(ing)
              return (
                <Fragment key={ing.id}>
                  <tr>
                    <td><strong>{ing.name}</strong></td>
                    <td className="muted">{ing.unit}</td>
                    <td className="num">{RM(ing.currentCost)}</td>
                    <td>{latest?.supplier ?? '—'}</td>
                    <td>
                      {!t && <span className="muted">–</span>}
                      {t && t.dir === 'up' && (
                        <span style={{ color: 'var(--bad)', fontWeight: 600 }}>▲ +{pct(t.pct)}</span>
                      )}
                      {t && t.dir === 'down' && (
                        <span style={{ color: 'var(--ok)', fontWeight: 600 }}>▼ {pct(t.pct)}</span>
                      )}
                    </td>
                    <td>
                      <button
                        className="btn ghost small"
                        onClick={() => setExpand(expand === ing.id ? null : ing.id)}
                      >
                        {expand === ing.id ? 'Hide' : 'Compare'}
                      </button>
                    </td>
                  </tr>
                  {expand === ing.id && (
                    <tr>
                      <td colSpan={6} style={{ background: 'var(--paper)' }}>
                        <table className="tbl">
                          <thead>
                            <tr>
                              <th>Date</th>
                              <th className="num">Cost</th>
                              <th>Supplier</th>
                            </tr>
                          </thead>
                          <tbody>
                            {h.map((pt) => {
                              const isCheapest = cheap !== null && Math.abs(pt.cost - cheap.cost) < 0.005
                              return (
                                <tr key={pt.date + pt.supplier} style={isCheapest ? { background: 'var(--ok-bg)' } : undefined}>
                                  <td>{fmtDate(pt.date)}</td>
                                  <td className="num">{RM(pt.cost)}</td>
                                  <td>
                                    {pt.supplier}{' '}
                                    {isCheapest && <span className="tag">cheapest source</span>}
                                  </td>
                                </tr>
                              )
                            })}
                          </tbody>
                        </table>
                        {cheap && (
                          <p className="muted" style={{ margin: '8px 0 0' }}>
                            Cheapest source across history: <strong>{cheap.supplier}</strong> at {RM(cheap.cost)} per {ing.unit}.
                          </p>
                        )}
                      </td>
                    </tr>
                  )}
                </Fragment>
              )
            })}
          </tbody>
        </table>
      </div>

      {/* ── FR-5.2: record purchase (owner only) ── */}
      {isOwner && (
        <div className="card mb">
          <h2 className="section-title">Record ingredient purchase</h2>
          <div className="form-grid mb">
            <label className="field">
              Supplier
              <input value={supplier} onChange={(e) => setSupplier(e.target.value)} placeholder="e.g. Wholesaler B" />
            </label>
            <label className="field">
              Date
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </label>
          </div>
          <table className="tbl mb">
            <thead>
              <tr>
                <th>Ingredient</th>
                <th className="num">Quantity</th>
                <th className="num">Unit cost (RM)</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {lines.map((l, i) => (
                <tr key={i}>
                  <td>
                    <select value={l.ingredientId} onChange={(e) => setLine(i, { ingredientId: e.target.value })}>
                      <option value="">Select ingredient…</option>
                      {data.ingredients.map((ing) => (
                        <option key={ing.id} value={ing.id}>{ing.name} ({ing.unit})</option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <input
                      type="number" min="0" step="any" value={l.qty}
                      onChange={(e) => setLine(i, { qty: e.target.value })} placeholder="e.g. 25"
                    />
                  </td>
                  <td>
                    <input
                      type="number" min="0" step="0.01" value={l.unitCost}
                      onChange={(e) => setLine(i, { unitCost: e.target.value })} placeholder="e.g. 3.20"
                    />
                  </td>
                  <td>
                    {lines.length > 1 && (
                      <button
                        className="btn ghost small"
                        onClick={() => setLines((ls) => ls.filter((_, k) => k !== i))}
                      >
                        Remove
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
            <button className="btn ghost small" onClick={() => setLines((ls) => [...ls, { ingredientId: '', qty: '', unitCost: '' }])}>
              + Add line
            </button>
            <label style={{ display: 'flex', gap: '6px', alignItems: 'center', fontSize: '13px', color: 'var(--ink-soft)' }}>
              <input
                type="checkbox" checked={receipt} onChange={(e) => setReceipt(e.target.checked)}
                style={{ width: 'auto' }}
              />
              Receipt attached (placeholder) — paper receipts fade, so we keep them digitally
            </label>
            <button className="btn" onClick={savePurchase}>Save purchase</button>
          </div>
        </div>
      )}

      {/* ── Purchases list ── */}
      <div className="card mb">
        <h2 className="section-title">Purchases</h2>
        <table className="tbl">
          <thead>
            <tr>
              <th>Date</th>
              <th>Supplier</th>
              <th>Items</th>
              <th className="num">Total</th>
              <th>Receipt</th>
            </tr>
          </thead>
          <tbody>
            {purchasesDesc.map((p) => {
              const names = p.lines.map((l) => `${ingName(l.ingredientId)} ×${l.qty}`)
              const summary = names.length > 3 ? names.slice(0, 3).join(', ') + ` +${names.length - 3} more` : names.join(', ')
              return (
                <tr key={p.id}>
                  <td>{fmtDate(p.date)}</td>
                  <td>{p.supplier}</td>
                  <td>{summary}</td>
                  <td className="num">{RM(p.total)}</td>
                  <td>{p.receiptImage ? <span className="tag">receipt on file</span> : <span className="muted">—</span>}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {/* ── FR-5.3: recipe costing ── */}
      <div className="card mb">
        <h2 className="section-title">Recipe costing — cost per unit &amp; margin</h2>
        <div className="form-grid mb" style={{ maxWidth: '260px' }}>
          <label className="field">
            Target margin for suggested price ({target}%)
            <input
              type="number" min="0" max="80" value={target}
              onChange={(e) => setTarget(Math.max(0, Math.min(80, Number(e.target.value) || 0)))}
            />
          </label>
        </div>
        <table className="tbl">
          <thead>
            <tr>
              <th>Product</th>
              <th>Recipe (per batch)</th>
              <th className="num">Batch cost</th>
              <th className="num">Yield</th>
              <th className="num">Cost / unit</th>
              <th className="num">Listed price</th>
              <th>Margin</th>
              <th className="num">Suggested @ {target}%</th>
            </tr>
          </thead>
          <tbody>
            {recipesRows.map(({ product, recipe }) => {
              if (!recipe) return null
              const cpu = costPerUnit(recipe, data.ingredients)
              const m = marginPct(product.price, cpu)
              const sugg = suggestedPrice(cpu, target / 100)
              return (
                <tr key={product.id}>
                  <td><strong>{product.name}</strong></td>
                  <td className="muted">
                    {recipe.lines.map((l) => `${ingName(l.ingredientId)} ×${l.qty}`).join(', ')}
                  </td>
                  <td className="num">{RM(recipeCost(recipe, data.ingredients))}</td>
                  <td className="num">{recipe.yieldsQty} {product.unit}s</td>
                  <td className="num">{RM(cpu)}</td>
                  <td className="num">{RM(product.price)}</td>
                  <td>{marginBadge(m)}</td>
                  <td className="num">{RM(sugg)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {/* ── FR-5.4: pricing helper ── */}
      <div className="grid cols-2">
        <div className="card">
          <h2 className="section-title">Pricing helper</h2>
          <div className="form-grid mb">
            <label className="field">
              Product
              <select value={helper?.id ?? ''} onChange={(e) => setHelperProduct(e.target.value)}>
                {withRecipe.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </label>
          </div>
          {helper && (
            <>
              <table className="tbl mb">
                <tbody>
                  <tr>
                    <td>Cost per unit</td>
                    <td className="num">{RM(helperCost)}</td>
                  </tr>
                  <tr>
                    <td>Current price</td>
                    <td className="num">{RM(helper.price)}</td>
                  </tr>
                  <tr>
                    <td>Current margin</td>
                    <td className="num">{pct(helperCurrentMargin)}</td>
                  </tr>
                </tbody>
              </table>
              <label className="field">
                Target margin: {helperMargin}%
                <input
                  type="range" min="0" max="80" step="1" value={helperMargin}
                  onChange={(e) => setHelperMargin(Number(e.target.value))}
                  style={{ padding: '0' }}
                />
              </label>
              <p style={{ margin: '10px 0 0', fontSize: '15px' }}>
                Suggested price: <strong>{RM(helperSuggested)}</strong>{' '}
                <span className="muted">(rounded up to the nearest RM 0.50)</span>
              </p>
            </>
          )}
        </div>
        <div className="card">
          <h2 className="section-title">Why this page matters</h2>
          <p>
            “From there I can cater how much I can sell this product and how much is my{' '}
            <em>keuntungan</em> (profit).” — the Owner
          </p>
          <p className="muted">
            The client currently does no margin calculation — this is her first costing tool.
            Every ingredient price you record here flows straight into recipe costs, margins and
            suggested prices, so pricing decisions stop being guesswork.
          </p>
        </div>
      </div>
    </>
  )
}
