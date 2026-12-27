# Nusalaris — Prototype Specification

**Version:** 1.0 · **Date:** 2026-12-27
**Project:** SSW3200 Digital Entrepreneurship (Module 2: Sales Management)
**Team:** Miguel & Co (Sanjay · Oscar · Harrendra · Chris · Rishikessh)
**Client:** the Owner — Kedai Makan Sihat (referred to as "KMS" in the meeting recording)

---

## 1. Product overview

Nusalaris (formerly "MexiClose") is a **web-based sales & payment management system** for Kedai Makan Sihat, a community food business run single-handedly by its owner. It replaces a monthly ritual — printing bank statements and cross-checking every transaction by hand, alone — with automated payment tracking, invoice/PO/receipt generation, outstanding-payment follow-ups, ingredient costing, and management analytics.

**One-sentence pitch:** *One place where Madam can see every sale, every payment, every unpaid invoice, and every sen of profit — without staying up to 3am reconciling.*

### Business context (from client meeting, 2026-11-23)

| Fact | Detail |
|---|---|
| Offerings | (1) Products: cookies, kuih, nasi lemak etc. RM 5–28 · (2) Catering: big-box orders & programmes |
| Channels | Permanent the local council kiosk · production base/workshop (walk-in purchase) · events/booths (e.g. a federal territory event venue) · WhatsApp orders |
| Customers | Normal (daily, pay immediately) · Government (single contact person, pays at end of programme, often 1–2 months late) |
| Payments today | Bank A QR terminal + printed static QR (venues without electricity) · bank transfer · cash. **All money lands in one bank account.** |
| Catering terms | 40–50% deposit upfront, balance after programme ends. Some clients pay nothing upfront (trust). Gov pays in full at end. |
| Records today | Excel only, keyed in manually. Physical receipts fade ("the wording will be disappeared"). |
| Revenue | modest monthly revenue with high variance; in weak months the owner tops up staff wages from personal funds. |
| Staff | Housewives focused on production only. Owner handles purchasing, recipes, marketing, sales, reconciliation — "A to Z". |
| Owner | senior, fast learner, familiar with Excel; wants full control herself after handover. |

### Pain points being solved

1. **Manual reconciliation** — prints bank statement, cross-checks one-by-one, alone, 1–3 hours (sometimes late at night), every month.
2. **Forgotten follow-ups** — outstanding payments tracked by memory + WhatsApp; "I lupa sendiri" (I forget myself). Invoices have no item summaries.
3. **Fading receipts** — physical purchase/sales receipts degrade; no digital archive linked to orders.
4. **No costing/pricing visibility** — no margin calculation today; "I did not do any calculation for that."
5. **No reporting** — income, profit, ability to pay team, utilities are opaque.

## 2. Users & permissions

| Role | Who | Capabilities |
|---|---|---|
| **Owner** | the Owner | Everything: view, create, edit, reconcile, mark paid, send reminders, manage team, settings |
| **Staff** | 1–2 production staff | **Key in data and view figures only** — no invoicing, no payment marking, no settings ("I need to control first") |

First version is **desktop/laptop web only** (owner is the only one with a laptop); responsive/mobile is a future iteration. ~2–3 total users.

## 3. Scope

### In scope (prototype)

- **Dashboard & analytics** — income, expenses (utilities, salaries), profit, product performance (best/worst sellers), monthly trends, "can I pay my team this month?"
- **Sales & invoicing** — record kiosk/workshop sales and catering orders; **auto-generate invoice / PO / receipt** documents with item summaries; deposit terms (40–50% upfront) for catering; government terms (pay at end).
- **Outstanding payments** — every invoice with paid/unpaid status visible "just by click"; deposit + balance tracking; aging; one-click reminder generation (WhatsApp-style message text + email draft); follow-up log.
- **Payment ingestion & reconciliation** — import a bank statement (CSV upload/paste), auto-match statement rows to open invoices, flag unmatched rows; manual match/unmatch; cash entries recorded manually (no bank trail).
- **Receipt archive** — store & retrieve purchase receipts and sales receipts digitally, linked to their orders/purchases (photo/scan placeholder in prototype).
- **Ingredient costing & pricing** — record ingredient purchases (with receipts), compare ingredient costs across time/suppliers, define recipes per product, compute cost per unit, suggest selling price with target margin, show actual margin per product.
- **Team & permissions** — owner/staff role switching to demonstrate the permission model.

### Out of scope (explicitly, per the meeting)

- Catalogue & marketing (another team's system handles it)
- foodpanda/Grab delivery platform integration (client's own team's pending task)
- Payment-provider webhooks with live fees (1.2% "2 sen per RM1" option was only "to be considered"; prototype uses **free bank-statement import** as chosen by the client — the provider path is future work)
- Inventory/tally management (noted as a weakness, deferred: "you may not need it yet at this stage")
- LHDN e-invoicing, taxes, payroll, refunds (never occurred), forecasting beyond simple trends
- Mobile app

### Prototype data policy

All external integrations (bank, WhatsApp, email, other teams' SBMS) are **simulated with realistic sample data**. The goal is proof-of-work, visual and verifiable — not live connections.

## 4. Functional requirements

### FR-1 Dashboard (Analytics)

- **FR-1.1** KPI tiles: this month's income, expenses, **profit**, outstanding total, utilities total, salaries total.
- **FR-1.2** "Team pay capacity" indicator: compares available profit vs. monthly salary commitment → *can I pay my team this month?* (the client's own definition of success).
- **FR-1.3** Monthly income/expense/profit trend chart (12 months).
- **FR-1.4** Product performance table: units sold, revenue, margin per product — flagged "push more" / "slow down" (client: "at least I can slow down the product that's not doing well and the product I'm seeing doing well I can push").
- **FR-1.5** Payment-method breakdown (QR / transfer / cash) and channel breakdown (kiosk / workshop / event / catering).
- **FR-1.6** Outstanding summary: count + amount overdue, aging buckets.

### FR-2 Sales & invoicing

- **FR-2.1** New sale (kiosk/workshop/event walk-up): pick products, quantity, payment method; if QR/transfer → status "awaiting payment"; cash → instantly paid.
- **FR-2.2** New catering order: customer (normal/government), event date, line items, **deposit % (default 40–50%)**, payment terms (balance after programme / gov pays at end / trust basis).
- **FR-2.3** Generate **invoice, PO, or receipt** document per order — auto-numbered (INV-YYYYMM-###, PO-…, RCP-…), with itemized summary (the client explicitly has no summaries today), business header (Kedai Makan Sihat), deposit and balance lines. Printable (browser print).
- **FR-2.4** Order list with filters (channel, status, customer type).
- **FR-2.5** Digital receipt archive: each document retrievable from its order; upload/attach a scan placeholder.

### FR-3 Outstanding payments

- **FR-3.1** One-click paid status per invoice ("just click then I will know that payment has not been made yet" — inverted: click to mark paid).
- **FR-3.2** Outstanding list: total due, deposit vs. balance split, due dates, days overdue, customer type (normal/gov — gov noted as 1–2 months late typically).
- **FR-3.3** **Reminder generator**: select an outstanding invoice → generates a ready-to-send WhatsApp message (client's habit) and an email draft (slides' proposal) with the amount, invoice number, and payment instructions; copy-to-clipboard; log the reminder with timestamp (solves "I lupa sendiri").
- **FR-3.4** Follow-up history per customer.

### FR-4 Payment ingestion & reconciliation

- **FR-4.1** Import bank statement: paste or upload CSV (Bank A-style sample provided); parse date, description, amount, credit/debit.
- **FR-4.2** **Auto-match engine**: match statement credits to open invoices by amount (+ fuzzy description on customer name/invoice number), present confidence; one click to accept/reject.
- **FR-4.3** Unmatched statement rows and unmatched invoices both visible for manual match.
- **FR-4.4** Reconciliation summary: this period matched total, unmatched total, and the time saved vs. manual checking (prototype shows "X transactions reconciled in Y seconds").
- **FR-4.5** Manual cash entry (no bank trail): record cash received, linked to an order, with who banked it in.

### FR-5 Ingredients, costing & pricing

- **FR-5.1** Ingredient catalog with current cost, unit, and **cost history per ingredient** (client: "know the basic of each ingredients that I purchase and I can compare").
- **FR-5.2** Record ingredient purchases (supplier, qty, price, receipt attachment) → updates cost history.
- **FR-5.3** Recipe builder: product → ingredients + quantities → **cost per unit**.
- **FR-5.4** Pricing helper: cost × target margin % → suggested price; show actual margin at current listed price. (Client does no calculation today.)
- **FR-5.5** Supplier comparison per ingredient (cheapest source highlighted).

### FR-6 Team & permissions

- **FR-6.1** Role switcher (demo login as Owner / Staff) that gates the UI per §2.
- **FR-6.2** Team roster with roles.

## 5. Non-functional requirements

- **NFR-1** Pure client-side static SPA — deploys to **Cloudflare Pages** (static build; no Workers needed). No server, no auth backend in prototype (role switch is a demo control).
- **NFR-2** State persists in-session (and to `localStorage` where cheap) — a prototype the team can demo and build upon later.
- **NFR-3** Clean visual design, light theme, Malay-business friendly copy (English UI, RM currency, dd MMM yyyy dates).
- **NFR-4** Codebase structured for **future iteration**: typed data model, separated domain logic (costing/matching/aging) from UI, seed data isolated in one module, documented README.
- **NFR-5** Runs locally with `npm install && npm run dev`; production build with `npm run build` verified via `vite preview`.

## 6. Data model (core entities)

```
Customer      { id, name, type: 'normal'|'government', phone, notes }
Product       { id, name, category, price, unit, recipeId? }
Ingredient    { id, name, unit, currentCost, costHistory: [{date, cost, supplier}] }
Purchase      { id, date, supplier, lines: [{ingredientId, qty, unitCost}], receiptImage?, total }
Recipe        { id, productId, lines: [{ingredientId, qty}], yieldsQty }
Order         { id, docNo, type: 'sale'|'catering', channel: 'kiosk'|'workshop'|'event'|'catering'|'whatsapp',
                customerId, date, dueDate?, lines: [{productId, qty, unitPrice}],
                depositPct?, terms?, status: 'draft'|'awaiting'|'partial'|'paid'|'overdue',
                payments: [{id, method: 'qr'|'transfer'|'cash', amount, date, matchedBy?}] }
StatementRow  { id, date, description, amount, matchedOrderId?, status: 'matched'|'unmatched'|'ignored' }
Expense       { id, month, type: 'utilities'|'salaries'|'other', amount }
Reminder      { id, orderId, channel: 'whatsapp'|'email', sentAt, note }
TeamMember    { id, name, role: 'owner'|'staff' }
```

Domain logic lives in `src/lib/` (not in components): invoice totals, deposit/balance computation, aging buckets, statement matching, recipe costing, margin.

## 7. Tech stack (prototype)

| Layer | Choice | Notes |
|---|---|---|
| Framework | React 18 + TypeScript + Vite | Static SPA |
| Routing | react-router-dom | HashRouter so CF Pages needs no rewrites |
| Charts | Recharts | Trend + breakdown charts |
| Styling | Plain CSS with design tokens | No external CSS framework |
| Data | In-repo seed module + localStorage | Sample data stands in for all integrations |
| Deploy | Cloudflare Pages, static output `dist/` | `npm run build` |

Future (post-prototype, per slides, subject to revision): Supabase persistence, Node API, HitPay webhooks, Resend email.

## 8. Success criteria (from the client's own words)

1. After handover, within 3 months: owner manages everything herself, focuses on selling, sees profit clearly, reliably pays team salaries.
2. Reconciliation is no longer a monthly multi-hour solo ritual.
3. Outstanding payments are never forgotten ("just click then I will know").
4. She can answer "how much should I sell this for and what's my profit?" from the system.

## 9. Open questions for next client touchpoint

1. Exact Bank A statement export format/columns (for CSV parser).
2. Which "other teams' systems" (SBMS et al.) must share data, and in what direction.
3. Invoice/PO numbering conventions the client's government contact expects.
4. Whether staff keying-in should be limited to specific screens.
5. Whether reminder channel should be WhatsApp Business API in future or manual copy-paste is acceptable.
