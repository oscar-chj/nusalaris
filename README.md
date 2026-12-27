# Nusalaris

**Sales & payment management prototype for Kedai Makan Sihat** — built by Miguel & Co for SSW3200 Digital Entrepreneurship (Module 2: Sales Management).

Nusalaris replaces the owner's monthly ritual — printing bank statements and cross-checking every transaction by hand, alone, late at night — with automated payment tracking, invoice/PO/receipt generation, outstanding-payment reminders, ingredient costing, and management analytics.

> *"Just click then I will know that payment has not been made yet."* — the Owner of Kedai Makan Sihat

## Status

**Prototype.** All external integrations (bank feed, WhatsApp, email, other teams' systems) are simulated with realistic sample data — proof of work, visually. The codebase is structured to be built upon: typed domain model, pure business logic in `src/lib/domain.ts`, seed data isolated in `src/data/seed.ts`.

## Run locally

```bash
npm install
npm run dev        # dev server
npm run build      # production build → dist/
npm run preview    # serve the production build
```

Requires Node 18+.

## Deploy

Static SPA — deploy `dist/` to **Cloudflare Pages** (framework preset: Vite; no Workers needed). Routing uses `HashRouter`, so no redirect rewrites are required.

## Pages

| Page | What it demonstrates |
|---|---|
| **Dashboard** | Income/expenses/profit KPIs, *can I pay my team this month?*, 12-month trend, product performance (push/slow-down), payment & channel breakdowns, outstanding aging |
| **Sales & Invoices** | Record kiosk/event/WhatsApp sales and catering orders (40–50% deposit terms, government end-of-programme terms), auto-numbered INV/PO/RCP documents with item summaries, printable, payment recording |
| **Outstanding** | One-click paid status, aging buckets, WhatsApp + email reminder generator with copy-to-clipboard and a follow-up log (solves *"I lupa sendiri"*) |
| **Reconcile** | Paste/upload a bank statement CSV → auto-match engine pairs credits to open invoices with confidence scores → accept/reject/manual match → manual cash entries |
| **Costing & Pricing** | Ingredient catalog with cost history & supplier comparison, purchase recording, recipe costing per unit, margin per product, suggested-price helper |
| **Team** | Owner/staff permission matrix (staff key in data & view figures only), roster, community-succession context |

A **role switch** (Owner ↔ Staff) in the sidebar demonstrates the permission model. "Reset sample data" restores the seed.

## Spec

See [`docs/SPEC.md`](docs/SPEC.md) for the full prototype specification, derived from the client meeting (2026-11-23) with the Owner and the Module 2 slide deck.

## Sample data

Try the **Reconcile** page with the sample bank statement in `docs/sample-statement.csv` — it contains new credits that the auto-match engine will pair to open invoices.

## Tech

React 18 · TypeScript · Vite · Recharts · plain CSS tokens. Future iterations (per spec): Supabase persistence, Node API, HitPay payment-provider webhooks, Resend email sending.
