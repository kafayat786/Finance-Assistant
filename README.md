# Personal Finance Assistant

A web app where you sign in, upload your bank transactions, and chat with an AI
about your money — ask about spending, scan receipts, track budgets, and more.

**Stack:** React + Vite (frontend) · Node + Express (backend) · MongoDB · Clerk (login) · Google Gemini (AI)

---

## What it can do

- **Chat about your money** — "How much did I spend on groceries last month?"
- **Scan a receipt** — upload a photo, the AI reads it, you confirm, it's saved.
- **Find subscriptions** — spots repeating charges automatically.
- **Flag unusual spending** — catches charges that are bigger than your normal.
- **Compare over time** — "Am I spending more than usual this month?"
- **Budgets** — set a limit and get warned when you're close.
- **Refund policy help** — ask a Gemini-powered chatbot questions answered from the refund policy.
- **Remembers you** — tell it "I get paid on the 1st" and it remembers.
- **Summaries & tips** — plain-English overview and where to cut back.

---

## How it works (3 key ideas)

1. **Picks the right effort for each question.** A cheap, fast AI first decides if a
   question is simple (a quick lookup) or complex (needs reasoning), and routes it to a
   cheaper or smarter model. We don't waste money running the big model on easy questions.

2. **The database does the math, not the AI.** All the number-crunching happens in
   MongoDB queries. The AI only gets small summaries to put into words. This keeps it
   fast and cheap even if you have years of transactions.

3. **The AI works in steps.** For harder questions it calls tools (like "get spending"
   or "compare months"), reads the results, and keeps going until it can answer.

---

## Trade-offs & what I skipped (6-hour build)

- **Login is Clerk** — no reason to build auth from scratch.
- **No live web search** — "what is this charge?" is answered from the AI's own knowledge
  (flagged as a best guess), because Gemini's free tier can't mix tools + web search.
- **No real bank connection** — uses CSV upload + a sample data generator instead.
- **No streaming, no background jobs, light tests** — left out to focus on the core.
- **Subscription detection** assumes monthly charges; weekly/yearly not handled yet.

---

## Run it locally

You need **Node 18+** installed. Everything else below is free.

### Step 1 — Get 3 free keys

1. **MongoDB** — install [MongoDB locally](https://www.mongodb.com/try/download/community)
   (gives you `mongodb://127.0.0.1:27017`), **or** make a free cluster at
   [MongoDB Atlas](https://www.mongodb.com/atlas) and copy its connection string.
2. **Clerk (login)** — make a free app at [clerk.com](https://clerk.com) → **API Keys**.
   Copy the **Publishable key** (`pk_...`) and **Secret key** (`sk_...`).
3. **Gemini (AI)** — get a free key at
   [aistudio.google.com/apikey](https://aistudio.google.com/apikey) (no card needed).

### Step 2 — Backend
```bash
cd backend
cp .env.example .env       # then open .env and paste your keys (see below)
npm install
node src/scripts/generateSample.js   # makes a sample CSV to test with
npm run dev                # runs on http://localhost:4000
```
Your `backend/.env` should look like:
```
MONGO_URI=mongodb://127.0.0.1:27017/finance_assistant
CLERK_SECRET_KEY=sk_test_xxx
GEMINI_API_KEY=xxx
```

### Step 3 — Frontend
```bash
cd frontend
cp .env.example .env       # paste your Clerk publishable key
npm install
npm run dev                # runs on http://localhost:5173
```
Your `frontend/.env` should look like:
```
VITE_CLERK_PUBLISHABLE_KEY=pk_test_xxx
VITE_API_URL=http://localhost:4000
```

### Step 4 — Use it
Open **http://localhost:5173**, sign up, go to the **Chat** tab, click the file icon to
upload `backend/data/sample_transactions.csv`, then ask things like *"How much did I spend
on groceries last month?"* or upload a receipt photo with the camera icon.

---

## Folder layout
```
backend/   Express API
  src/
    config/    settings + database connection
    models/    data shapes (transactions, budgets, memory, receipts)
    services/  ingest.js (clean CSV) · analytics.js (the math)
    agent/     router.js (pick model) · tools.js · run.js (AI loop + receipts)
    routes/    chat, data (dashboard/upload), receipt
frontend/  React app
  src/
    components/  Chat, Dashboard, TransactionsTable, Insights, Budgets
    lib/         api.js (talks to backend) · theme.js (light/dark)
```
