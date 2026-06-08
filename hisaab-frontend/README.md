# Hisaab — Smart books for every Pakistani business

AI-powered bookkeeping web app that turns a photo of a receipt into a ledger entry, a live profit & loss dashboard, and an FBR-ready monthly tax summary. See `../Hisaab_PRD.md` and `../Hisaab_Design_Document.md` for the full spec this build follows.

## Running locally

The app has two parts: the **frontend** (Vite + React) and a small **backend** (Express) that holds the Gemini API key server-side and proxies receipt images to Gemini Vision (PRD NFR 7.4 — the key must never reach the browser).

### 1. Install dependencies

```
npm install
```

### 2. Configure your Gemini API key

```
cp server/.env.example server/.env
```

Then open `server/.env` and paste a free key from [Google AI Studio](https://aistudio.google.com/apikey) into `GEMINI_API_KEY`. This file is gitignored — your key never leaves your machine.

> Without a key, the app still runs end-to-end: scanning a receipt will surface the "Could not reach AI — please try again or add manually" message and the manual-entry fallback, exactly per the PRD §10.3 error matrix and §15 risk mitigation (the dashboard, ledger, and tax summary are pre-populated with demo data and fully usable without any live AI call).

### 3. Run frontend + backend together

```
npm run dev:all
```

This starts the Vite dev server (default `http://localhost:5173`) and the Express backend (`http://localhost:3001`). Vite proxies `/api/*` requests to the backend (see `vite.config.ts`), so the frontend just calls `fetch('/api/extract-receipt', ...)`.

You can also run them separately: `npm run dev` (frontend only) and `npm run server` (backend only).

### Other scripts

```
npm run build     # type-check and production build
npm run lint      # ESLint
npm run preview   # preview a production build
```

## Architecture notes

- `src/services/receiptService.ts` — POSTs the receipt image to `/api/extract-receipt` and maps backend responses/errors to the UI (PRD §10.1/§10.3).
- `server/index.js` — Express route that loads `GEMINI_API_KEY` from `server/.env`, sends the image + the exact system prompt from PRD §10.2 to `gemini-1.5-flash`, validates the JSON it returns, and discards the image immediately — nothing is written to disk.
- `src/data/demoTransactions.ts` — the pre-loaded "Rehman General Store, May 2026" dataset from PRD Appendix B; the dashboard, ledger, and tax summary are all computed from this list (PRD §11.2 — "Dashboard State: Computed, not stored").
