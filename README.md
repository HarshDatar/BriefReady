# BriefReady

**Grounded Intake Auditor** — turn messy client requests into verified, quote-backed project briefs.

BriefReady extracts requirements across 7 core scoping categories, verifies every quote verbatim against the client's original message (or reply), downgrades any invented numbers or dates, and runs a live clarification loop that tracks exactly what changed after a client responds.

---

## Why BriefReady?

Freelancers and agencies regularly lose time to vague client messages like *"build a modern website quickly"*. Standard AI summaries often hallucinate timelines, budgets, or deliverables. BriefReady separates **what the client actually said** from **what is still unknown**:

- **Verbatim Quote Verification** — Every `confirmed` or `unclear` requirement must contain a quote that exists verbatim in the client request or reply. Unquoted claims are automatically reset to `missing` (`To be confirmed`).
- **Hallucination Guard** — If the model introduces a number or date that does not appear in its cited quote, the verifier automatically replaces the text with the raw quote and downgrades the status to `unclear`.
- **7-Category Coverage Guarantee** — Always audits all core categories: `pages`, `features`, `content`, `deadline`, `definition_of_done`, `responsibilities`, and `budget` (plus optional `constraints`).
- **Client Reply & Delta Tracking** — Paste a client's reply to re-audit the request, override older assumptions, and see an exact list of newly confirmed or updated items.
- **Provenance-Tracked Brief Editor & Export** — Edit briefs with automatic `Client-quoted`, `Manual edit`, and `To be confirmed` tags, manage a 7-category deliverables checklist, and export to **PDF** or **Markdown**.
- **Prompt-Injection Defense** — Client input is wrapped in escaped XML delimiters (`<request>`, `<reply>`) and treated strictly as untrusted data.

---

## Tech Stack

- **Frontend:** React 19, Vite 8, TypeScript, Tailwind CSS 4, `lucide-react`, `jspdf`
- **Backend (local/Node):** Express (`server.ts`) serving `/api/health`, `/api/audit`, and Vite dev middleware (or static `dist/` in production)
- **Backend (Vercel Serverless):** Self-contained `api/audit.ts` and `api/health.ts` configured via `vercel.json`
- **AI & Validation:** `@google/genai` (default model `gemini-3.5-flash-lite`) + Zod v4 structured output
- **Testing:** Vitest (`tests/verify.test.ts`)
- **Storage:** Browser `localStorage` (no database or login required for immediate testing)

---

## Project Structure

```text
├── api/
│   ├── audit.ts              # Self-contained Vercel POST /api/audit handler
│   └── health.ts             # Vercel GET /api/health handler
├── lib/
│   ├── llm.ts                # Gemini extraction helper (server.ts)
│   ├── schema.ts             # Shared Zod schemas & types
│   └── verify.ts             # Deterministic quote verifier & diff()
├── src/
│   ├── components/app/       # Dashboard, New Audit, Active Projects, Results, Brief Editor, Exports
│   ├── lib/                  # Client-side quote span highlighter helpers
│   ├── services/             # API client, localStorage persistence, PDF/Markdown export
│   ├── types/                # TypeScript domain types
│   ├── App.tsx               # Shell & routing
│   └── index.css             # Styling & design tokens
├── tests/
│   └── verify.test.ts        # Unit tests for deterministic verification & diff
├── server.ts                 # Express server for local dev & Node hosting
├── vercel.json               # Vercel build, function duration & SPA rewrite config
└── .env.example              # Environment variable template
```

---

## Environment Variables

Copy `.env.example` to `.env` for local development:

```env
GEMINI_API_KEY="your_ai_studio_api_key"
GEMINI_MODEL="gemini-3.5-flash-lite"
```

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `GEMINI_API_KEY` | Yes (for live AI audits) | — | Standard `AIza...` Gemini API key. Never expose this to the client or commit it to Git. |
| `GEMINI_MODEL` | No | `gemini-3.5-flash-lite` | Optional model override used by `/api/audit`. |

> **Security note:** `GEMINI_API_KEY` is read exclusively on the server (`server.ts` and `api/audit.ts`). Do **not** prefix it with `VITE_`.

---

## Local Development

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables
cp .env.example .env
# Add your GEMINI_API_KEY to .env

# 3. Start the full-stack dev server (port 3000)
npm run dev
```

Open `http://localhost:3000`.

### Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Express + Vite full-stack dev server (`tsx server.ts`) |
| `npm run build` | Build the production frontend into `dist/` |
| `npm run start` | Run the Node server serving `dist/` and `/api/*` |
| `npm run test` | Run Vitest unit tests (`tests/verify.test.ts`) |
| `npm run lint` | Type-check the codebase (`tsc --noEmit`) |

---

## API Reference

### `GET /api/health`

Returns server readiness and whether `GEMINI_API_KEY` is configured (without revealing the key).

```json
{
  "ok": true,
  "aiConfigured": true
}
```

### `POST /api/audit`

Audits a client request (and optional follow-up reply) with Zod validation, rate limiting (30 req/min per IP), Gemini extraction, and deterministic quote verification.

**Request body:**

```json
{
  "request": "Build a modern website quickly for $3,000.",
  "reply": "We need 5 pages: Home, Services, About, Portfolio, and Contact.",
  "previousItems": []
}
```

- `request` (required): 1–8,000 characters
- `reply` (optional): up to 4,000 characters
- `previousItems` (optional): previous audit items used to compute `changes`

**Response (`200 OK`):**

```json
{
  "items": [
    {
      "category": "pages",
      "text": "5 pages: Home, Services, About, Portfolio, and Contact",
      "status": "confirmed",
      "quote": "5 pages: Home, Services, About, Portfolio, and Contact",
      "source": "client_reply"
    }
  ],
  "questions": [
    "What is your target launch date?"
  ],
  "changes": [
    "pages: 5 pages: Home, Services, About, Portfolio, and Contact (confirmed)"
  ]
}
```

---

## Deploying to Vercel

1. Push this repository to GitHub (the included `vercel.json` automatically configures the Vite build, `dist/` output, SPA rewrites excluding `/api/*`, and a 60s timeout for `api/audit.ts`).
2. Import the repository in **Vercel**.
3. Go to **Settings → Environment Variables** and add:
   - **Key:** `GEMINI_API_KEY`
   - **Value:** your `AIza...` Gemini API key
   - **Environments:** Production, Preview, Development
4. Click **Save**, then trigger a **Redeploy** from the **Deployments** tab.
5. Verify the deployment by opening `https://<your-vercel-url>/api/health` and confirming it returns:

```json
{ "ok": true, "aiConfigured": true }
```

---

## Testing

Run the deterministic verifier and diff test suite:

```bash
npm test
```

You can also quickly test the live UI end-to-end with one of the built-in sample scenarios on **New Audit** (or paste any messy client email/DM and follow up with a **Client Reply**).
