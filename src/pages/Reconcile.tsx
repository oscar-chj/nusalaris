// ── FR-4 Payment ingestion & reconciliation ────────────────────────────────
import { useState, type ChangeEvent } from 'react'
import { PageHead } from '../App'
import { useStore } from '../lib/store'
import type { MatchSuggestion, StatementRow } from '../types'
import { RM, fmtDate, today, orderOutstanding, parseStatement, autoMatch, type ParsedRow } from '../lib/domain'

const CHANNEL_ICON: Record<StatementRow['status'], string> = { matched: '✓', unmatched: '⚠', ignored: '·' }

export default function Reconcile({ toast }: { toast: (msg: string) => void }) {
  const { data, role, update, addPayment, patchOrder } = useStore()
  const owner = role === 'owner'
  const cust = (id: string) => data.customers.find((c) => c.id === id)

  const [pasted, setPasted] = useState('')
  const [preview, setPreview] = useState<ParsedRow[]>([])
  const [suggestions, setSuggestions] = useState<MatchSuggestion[] | null>(null)
  const [matchedCount, setMatchedCount] = useState(0)
  const [elapsed, setElapsed] = useState<number | null>(null)
  const [matchSel, setMatchSel] = useState<Record<string, string>>({})
  const [cashOrder, setCashOrder] = useState('')
  const [cashAmount, setCashAmount] = useState('')
  const [cashDate, setCashDate] = useState(today())
  const [cashWho, setCashWho] = useState('')

  const openOrders = data.orders.filter((o) => orderOutstanding(o) > 0)
  const matchedTotal = data.statementRows
    .filter((r) => r.status === 'matched')
    .reduce((s, r) => s + r.amount, 0)
  const unmatchedTotal = data.statementRows
    .filter((r) => r.status === 'unmatched')
    .reduce((s, r) => s + r.amount, 0)

  // ── Import (FR-4.1) ─────────────────────────────────────────────────────
  const onFile = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    if (!f) return
    const reader = new FileReader()
    reader.onload = () => setPreview(parseStatement(String(reader.result ?? '')))
    reader.readAsText(f)
    setPasted('')
  }
  const onPaste = () => setPreview(parseStatement(pasted))
  const doImport = () => {
    if (!preview.length) return
    const rows: StatementRow[] = preview.map((p, i) => ({
      id: `s-${Date.now()}-${i}`,
      date: p.date,
      description: p.description,
      amount: p.amount,
      status: 'unmatched',
    }))
    update('statementRows', [...data.statementRows, ...rows])
    setPreview([])
    setPasted('')
    setMatchedCount(0)
    setSuggestions(null)
    toast(`Imported ${rows.length} transaction${rows.length === 1 ? '' : 's'} as unmatched`)
  }

  // ── Auto-match (FR-4.2) ─────────────────────────────────────────────────
  const runAutoMatch = () => {
    const t0 = Date.now()
    const sugg = autoMatch(data.statementRows, data.orders, data.customers)
    setSuggestions(sugg)
    setElapsed(sugg.length ? (Date.now() - t0) / 1000 : null)
  }

  const acceptSuggestion = (s: MatchSuggestion) => {
    const row = s.statementRow
    update('statementRows', data.statementRows.map((r) =>
      r.id === row.id ? { ...r, status: 'matched' as const, matchedOrderId: s.order.id, confidence: s.confidence } : r
    ))
    addPayment(s.order.id, { method: 'transfer', amount: row.amount, date: row.date, matchedBy: 'auto' })
    setMatchedCount((n) => n + 1)
    setSuggestions((cur) => (cur ? cur.filter((x) => x.statementRow.id !== row.id) : cur))
    toast(`Matched ${RM(row.amount)} to ${s.order.docNo}`)
  }

  const rejectSuggestion = (s: MatchSuggestion) => {
    const row = s.statementRow
    update('statementRows', data.statementRows.map((r) => (r.id === row.id ? { ...r, status: 'ignored' as const } : r)))
    setSuggestions((cur) => (cur ? cur.filter((x) => x.statementRow.id !== row.id) : cur))
  }

  const manualMatch = (row: StatementRow, orderId: string) => {
    if (!orderId) return
    update('statementRows', data.statementRows.map((r) =>
      r.id === row.id ? { ...r, status: 'matched' as const, matchedOrderId: orderId } : r
    ))
    addPayment(orderId, { method: 'transfer', amount: row.amount, date: row.date, matchedBy: 'manual' })
    setMatchSel((m) => ({ ...m, [row.id]: '' }))
    toast(`Manually matched ${RM(row.amount)} — payment recorded`)
  }

  const recordCash = () => {
    const amt = Number(cashAmount)
    if (!cashOrder || !amt || amt <= 0) {
      toast('Pick an order and enter the amount')
      return
    }
    addPayment(cashOrder, {
      method: 'cash', amount: amt,
      date: cashDate || today(),
      matchedBy: 'cash-entry',
    })
    if (cashWho.trim()) {
      const ord = data.orders.find((o) => o.id === cashOrder)
      const note = `Cash ${RM(amt)} banked in by ${cashWho.trim()} (${cashDate || today()})`
      patchOrder(cashOrder, { notes: ord?.notes ? `${ord.notes}\n${note}` : note })
    }
    setCashOrder('')
    setCashAmount('')
    setCashWho('')
    toast(`Cash payment ${RM(amt)} recorded${cashWho ? ` — banked in by ${cashWho}` : ''}`)
  }

  const totalProcessed = data.statementRows.length

  return (
    <>
      <PageHead title="Reconcile payments" sub="Bank statement → matched invoices, without the evening of squinting." />

      <div className="card" style={{ marginBottom: 16 }}>
        <p className="muted" style={{ margin: 0 }}>
          Every month Madam prints the bank statement and checks each transaction by hand, alone, for hours. This replaces that.
        </p>
      </div>

      {/* Import */}
      <div className="card" style={{ marginBottom: 16 }}>
        <h2 className="section-title">1 · Import bank statement</h2>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
          <div>
            <label className="field">
              Paste CSV lines (date, description, amount)
              <textarea
                rows={5}
                value={pasted}
                onChange={(e) => setPasted(e.target.value)}
                placeholder={'06/01/2027,IBG CR PERSATUAN PENDUDUK A,525.00\n07/01/2027,IBG CR LIM ENTERPRISE,800.00'}
              />
            </label>
            <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
              <button className="btn ghost" onClick={onPaste} disabled={!pasted.trim()}>Parse pasted lines</button>
              <input
                type="file"
                accept=".csv,.txt"
                onChange={onFile}
                style={{ maxWidth: 260 }}
                disabled={!owner}
              />
            </div>
            {!owner && <p className="muted" style={{ fontSize: 12, margin: '6px 0 0' }}>Owner only.</p>}
          </div>
          {preview.length > 0 && (
            <div>
              <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 6 }}>Preview — {preview.length} rows</div>
              <table className="tbl">
                <thead><tr><th>Date</th><th>Description</th><th className="num">Amount</th></tr></thead>
                <tbody>
                  {preview.map((p, i) => (
                    <tr key={i}><td>{fmtDate(p.date)}</td><td>{p.description}</td><td className="num">{RM(p.amount)}</td></tr>
                  ))}
                </tbody>
              </table>
              {owner && (
                <button className="btn" style={{ marginTop: 10 }} onClick={doImport}>
                  Import {preview.length} rows
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Auto-match */}
      <div className="card" style={{ marginBottom: 16 }}>
        <h2 className="section-title">2 · Auto-match (find payments)</h2>
        <button className="btn" onClick={runAutoMatch} disabled={!owner}>
          Auto-match (find payments)
        </button>
        {suggestions && suggestions.length === 0 && (
          <p className="muted" style={{ margin: '10px 0 0' }}>No suggestions — no unmatched statement row lines up with an open invoice.</p>
        )}
        {suggestions && suggestions.length > 0 && (
          <>
            <div className="grid" style={{ marginTop: 12 }}>
              {suggestions.map((s) => (
                <div key={s.statementRow.id + s.order.id} className="card" style={{ background: 'var(--paper)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                    <div style={{ fontSize: 13 }}>
                      <div><strong>{fmtDate(s.statementRow.date)}</strong> — {s.statementRow.description}</div>
                      <div><strong className="num" style={{ display: 'block', textAlign: 'left' }}>{RM(s.statementRow.amount)}</strong></div>
                      <div className="muted">↕</div>
                      <div><strong>{s.order.docNo}</strong> — {cust(s.order.customerId)?.name ?? '—'}</div>
                      <div className="muted">outstanding {RM(orderOutstanding(s.order))}</div>
                    </div>
                    <div style={{ minWidth: 140, flex: '0 0 160px' }}>
                      <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 4 }}>
                        {Math.round(s.confidence * 100)}% confident
                      </div>
                      <div style={{ height: 6, background: 'var(--line)', borderRadius: 4, overflow: 'hidden', marginBottom: 6 }}>
                        <div
                          style={{
                            width: `${Math.round(s.confidence * 100)}%`,
                            height: '100%',
                            background: s.confidence >= 0.75 ? 'var(--ok)' : s.confidence >= 0.5 ? 'var(--warn)' : 'var(--bad)',
                          }}
                        />
                      </div>
                      <div className="muted" style={{ fontSize: 12 }}>{s.reason}</div>
                      {owner && (
                        <div style={{ display: 'flex', gap: 6, marginTop: 10 }}>
                          <button className="btn small" onClick={() => acceptSuggestion(s)}>Accept</button>
                          <button className="btn ghost small" onClick={() => rejectSuggestion(s)}>Reject</button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Manual cash entry (FR-4.5) */}
      <div className="card" style={{ marginBottom: 16 }}>
        <h2 className="section-title">3 · Manual cash entry</h2>
        <p className="muted" style={{ marginTop: 0, fontSize: 13 }}>
          Cash has no bank trail — record it here when the team banks it in.
        </p>
        <div className="form-grid">
          <label className="field">
            Order
            <select value={cashOrder} onChange={(e) => setCashOrder(e.target.value)} disabled={!owner}>
              <option value="">— pick an open order —</option>
              {openOrders.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.docNo} — {cust(o.customerId)?.name ?? '—'} ({RM(orderOutstanding(o))} outstanding)
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Amount (RM)
            <input type="number" min="0" step="0.01" value={cashAmount} onChange={(e) => setCashAmount(e.target.value)} disabled={!owner} />
          </label>
          <label className="field">
            Date
            <input type="date" value={cashDate} onChange={(e) => setCashDate(e.target.value)} disabled={!owner} />
          </label>
          <label className="field">
            Who banked it in
            <input value={cashWho} onChange={(e) => setCashWho(e.target.value)} placeholder="e.g. Staff A" disabled={!owner} />
          </label>
        </div>
        {owner && <button className="btn" style={{ marginTop: 10 }} onClick={recordCash}>Record cash payment</button>}
      </div>

      {/* Statement table + manual match */}
      <div className="card" style={{ marginBottom: 16 }}>
        <h2 className="section-title">4 · Current statement</h2>
        <table className="tbl">
          <thead>
            <tr><th>Date</th><th>Description</th><th className="num">Amount</th><th>Status</th><th>Matched order</th>{owner && <th>Manual match</th>}</tr>
          </thead>
          <tbody>
            {data.statementRows.map((r) => {
              const order = r.matchedOrderId ? data.orders.find((o) => o.id === r.matchedOrderId) : undefined
              return (
                <tr key={r.id}>
                  <td>{fmtDate(r.date)}</td>
                  <td>{r.description}</td>
                  <td className="num">{RM(r.amount)}</td>
                  <td>
                    <span className={'badge ' + (r.status === 'matched' ? 'ok' : r.status === 'unmatched' ? 'warn' : 'muted')}>
                      {CHANNEL_ICON[r.status]} {r.status}
                    </span>
                    {r.confidence != null && r.status === 'matched' && (
                      <span className="muted" style={{ fontSize: 11.5, marginLeft: 6 }}>
                        {Math.round(r.confidence * 100)}% auto
                      </span>
                    )}
                  </td>
                  <td>{order ? <strong>{order.docNo}</strong> : <span className="muted">—</span>}</td>
                  {owner && (
                    <td>
                      {r.status === 'unmatched' ? (
                        <div style={{ display: 'flex', gap: 6 }}>
                          <select
                            value={matchSel[r.id] ?? ''}
                            onChange={(e) => setMatchSel((m) => ({ ...m, [r.id]: e.target.value }))}
                            style={{ width: 'auto', minWidth: 160 }}
                          >
                            <option value="">— pick order —</option>
                            {openOrders.map((o) => (
                              <option key={o.id} value={o.id}>{o.docNo} — {cust(o.customerId)?.name ?? '—'}</option>
                            ))}
                          </select>
                          <button className="btn small" onClick={() => manualMatch(r, matchSel[r.id] ?? '')}>Match</button>
                        </div>
                      ) : (
                        <span className="muted">—</span>
                      )}
                    </td>
                  )}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {/* Summary (FR-4.4) */}
      <div className="card">
        <h2 className="section-title">Reconciliation summary</h2>
        <div className="grid cols-3">
          <div className="kpi ok">
            <div className="k-label">Matched this period</div>
            <div className="k-value">{RM(matchedTotal)}</div>
            <div className="k-note">{data.statementRows.filter((r) => r.status === 'matched').length} transactions</div>
          </div>
          <div className="kpi warn">
            <div className="k-label">Unmatched</div>
            <div className="k-value">{RM(unmatchedTotal)}</div>
            <div className="k-note">{data.statementRows.filter((r) => r.status === 'unmatched').length} transactions</div>
          </div>
          <div className="kpi">
            <div className="k-label">Transactions processed</div>
            <div className="k-value">{totalProcessed}</div>
            <div className="k-note">
              {elapsed != null ? (
                <>⏱ {matchedCount || totalProcessed} transaction{(matchedCount || totalProcessed) === 1 ? '' : 's'} reconciled in {elapsed.toFixed(1)} seconds — previously hours by hand</>
              ) : (
                <>⏱ reconciled in seconds, not hours — previously {totalProcessed} transactions checked by hand</>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
