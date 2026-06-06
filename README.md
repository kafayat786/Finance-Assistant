# Personal Finance Assistant

An AI-driven, multi-user financial companion. Users sign in, import their transaction
history, and talk to an assistant in plain language about their money — including
uploading a photo of a receipt.

> Built for the Full Stack AI Engineer take-home. This README is the design note:
> it explains **what I built, what I deliberately skipped, and why**.

---

## TL;DR — what works

- **Auth & multi-tenancy** — Clerk for sign-in; every query is scoped to `userId`.
- **CSV import with a real cleaning pipeline** — dedupe, tolerant date/amount parsing,
  header-alias mapping, and junk-row quarantine with a report back to the user.
- **Conversational assistant** with a **router** that picks the cheapest model/effort
  that can answer, and a bounded tool-calling loop for the harder questions.
- **Receipt OCR** via a vision model → structured extraction → **user confirms** before
  it becomes an expense (graceful handling of blurry/rotated/foreign receipts).
- **Analytics done in MongoDB aggregation pipelines** (not in the LLM): spending
  queries, time comparison, recurring-subscription detection, anomaly flagging,
  budget tracking.
- **User memory** — durable facts ("I get paid on the 1st") stored and injected into
  later prompts.
- **Dashboard** — overview stats, server-paginated transactions table (PrimeReact
  DataTable), subscriptions, unusual-activity, and budgets.

---

## Architecture

```
React (Vite) + PrimeReact + Tailwind        ── Clerk (sign-in)
        │  REST + Bearer(Clerk JWT)
Express API ── clerkMiddleware → requireUser (scopes everything to userId)
        │
   ┌────┴── Router (cheap classifier) ── picks tier + model ───────────────┐
   │                                                                        │
 simple tier (Flash-Lite, ≤3 steps)            complex tier (Flash, ≤6 steps)
   │                                                                        │
   └──────────────── Tool-calling loop over deterministic tools ───────────┘
                                   │
        MongoDB aggregation pipelines (the math)         Gemini vision (receipts)
                                   │
   Mongo: transactions · budgets · userMemory · receipts
```

### The three ideas the brief is really testing

**1. Route, don't brute-force every request.**
The ten capabilities are *not the same kind of work*. A cheap classifier
([`agent/router.js`](backend/src/agent/router.js)) tags each message `simple` or
`complex`. Simple lookups ("how much on groceries last month") run on **Gemini 2.5
Flash-Lite** with a tight step budget. Complex/ambiguous requests, time comparisons, and
unknown-merchant explanations run on the stronger **Gemini 2.5 Flash**. This is the
cost/latency lever — we don't pay for heavy reasoning on a one-shot total.

**2. The database does the math; the LLM only phrases small summaries.**
All aggregation lives in [`services/analytics.js`](backend/src/services/analytics.js) as
MongoDB pipelines. The model never sees raw transactions — it calls a tool like
`compare_periods` and gets back a 6-number monthly series. **This is the answer to
"holds up at 10×–100× data":** token cost and latency stay flat regardless of how many
years of history a user has, because the work is pushed into indexed DB queries, not the
context window.

**3. Multi-step, recoverable agent.**
[`agent/run.js`](backend/src/agent/run.js) runs a tool loop: the model decides which
tools to call, sees results, and continues until it can answer or hits a step cap. Tool
errors are returned to the model as data so it can recover rather than crash.

---

## How each requested capability is handled

| # | Capability | Approach | Tier |
|---|---|---|---|
| 1 | Spending questions | `query_spending` aggregation (totals, by-category, top purchases) | simple |
| 2 | Read a receipt | Vision extraction → confirm dialog → transaction | n/a (vision) |
| 3 | Recurring subscriptions | Group by normalized merchant + monthly-cadence check | simple |
| 4 | Flag unusual activity | Per-category mean/stddev; flag > 2.5σ | simple |
| 5 | Compare across time | Monthly spend series + delta vs average | complex |
| 6 | Track a budget | `get_budget_status` / `set_budget`; warning at 80% | simple |
| 7 | Look up unfamiliar charges | Model explains the merchant from general knowledge (best-guess flagged) | complex |
| 8 | Plain-English summary | Aggregations → model phrases the numbers | complex |
| 9 | Suggest where to cut back | Spend breakdown + subscriptions → model reasons | complex |
| 10 | Remember user context | `save_memory` tool → injected into system prompt | simple |

---

## Handling the unexpected (explicitly built in)

- **Messy CSV** — [`services/ingest.js`](backend/src/services/ingest.js) maps varied
  headers, parses `-$42.10` / `(42.10)` formats, rejects rows missing date/amount into a
  quarantine report, and dedupes via a content hash (unique index). Verified against a
  planted-mess sample: 742 rows → 736 clean, 3 junk rejected, dupes collapsed.
- **Blurry/rotated/foreign receipt** — the vision prompt returns a `confidence` flag; low
  confidence shows a warning and never auto-records — the user confirms/corrects first.
- **Ambiguous question** — the system prompt instructs the agent to ask one clarifying
  question instead of guessing.
- **Unanswerable from data** — instructed to say so plainly, not fabricate.
- **Best-guess merchant explanations** — when explaining an unfamiliar charge from the
  model's general knowledge, it's instructed to flag it as a best guess rather than assert
  it as fact.
- **Slow/expensive request** — bounded step counts + DB-side aggregation; no naive
  full-history scans ever reach the model.

---

## Tech choices & trade-offs

- **MERN + Clerk** — chosen for speed of delivery (my strongest stack). Auth is commodity
  work, so Clerk is bought, not built. Mongo's aggregation framework covers every
  analytic the brief needs.
- **Why Mongo over SQL** — the task leans on time-window aggregations, which Mongo's
  `$group`/`$stdDevPop`/date operators handle well; flexible documents also suit messy,
  varied CSV imports. (SQL would be an equally defensible choice.)
- **Model tiers (Gemini)** — Gemini 2.5 **Flash-Lite** for routing + simple lookups,
  **Flash** for complex reasoning + vision. All on Gemini's free tier. Model IDs are env
  vars, so the cost/quality balance can be retuned (or the provider swapped) without code
  changes — the LLM layer is isolated to `agent/`.
- **Chat history kept client-side** — sent as recent turns per request. Simple and
  stateless; a `Conversation` collection is the obvious next step.

## Intentionally skipped / stubbed (6-hour scope)

- **No real bank integration** — CSV import + a sample generator stand in for the mock
  bank endpoint.
- **No live web lookup** — capability #7 ("look up unfamiliar charges online") is served
  by the model's general knowledge rather than a live search. Gemini's free tier can't
  cleanly combine function-calling with Google Search grounding in one call, so I chose a
  best-guess explanation (clearly flagged) over a fragile integration. Adding grounding —
  or a dedicated search step — is a clean drop-in later.
- **No streaming responses** — replies return as a single JSON payload. Streaming (SSE)
  is the clear UX upgrade but wasn't core to the evaluation.
- **No background jobs** — anomaly/recurring detection runs on-request. At scale these
  would become precomputed rollups refreshed by a worker.
- **Light test coverage** — the cleaning pipeline and analytics were verified manually
  (see commands below); no full test suite.
- **Conversation persistence, rate limiting, and per-user cost caps** are noted but not
  implemented.

## Known limitations

- Recurring detection assumes monthly cadence (25–35 day gaps); weekly/annual not yet
  covered.
- Category inference is keyword-based; good enough for a demo, not exhaustive.
- Free-tier Gemini has per-minute rate limits (esp. Pro at 5 RPM), so the smart tier uses
  Flash; heavy concurrent use would need paid quota.

---

## Running it locally

### Prerequisites
- Node 18+, a MongoDB instance (local or Atlas), a [Clerk](https://clerk.com) app, and a
  free [Gemini API key](https://aistudio.google.com/apikey) (no credit card required).

### Backend
```bash
cd backend
cp .env.example .env        # fill in MONGO_URI, CLERK_SECRET_KEY, GEMINI_API_KEY
npm install
node src/scripts/generateSample.js   # writes data/sample_transactions.csv
npm run dev                 # http://localhost:4000
```

### Frontend
```bash
cd frontend
cp .env.example .env        # fill in VITE_CLERK_PUBLISHABLE_KEY
npm install
npm run dev                 # http://localhost:5173
```

Sign in, open the **Chat** tab, click the file icon to upload
`backend/data/sample_transactions.csv`, then ask:
- *"How much did I spend on groceries last month?"*
- *"What subscriptions am I paying for?"*
- *"Am I spending more than usual this month?"*
- *"Remember that I get paid on the 1st."*

Upload a receipt photo with the camera icon to test OCR.

### Verifying the data pipeline (no DB needed)
```bash
cd backend
node src/scripts/generateSample.js   # regenerates the messy sample
```

---

## Repository layout
```
backend/
  src/
    config/      env + mongo connection
    models/      Transaction, Budget, UserMemory, Receipt
    services/    ingest.js (cleaning), analytics.js (aggregations)
    agent/       router.js (tier select), tools.js, run.js (loop + vision)
    routes/      chat, data (dashboard + upload), receipt
    scripts/     generateSample.js
frontend/
  src/
    components/  Chat, Dashboard, TransactionsTable, Insights, Budgets, ReceiptConfirm
    lib/         api.js (fetch + Clerk token)
```
