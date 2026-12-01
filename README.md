# TrendRadar

**Know what's trending. Before everyone else.**

TrendRadar is an AI-powered daily search intelligence platform. It collects Google Trends "Trending Now" RSS
data on a schedule, stores every observation in Firestore, classifies keywords, tracks their trajectory and
turns them into content opportunities with a local Hugging Face model by default.

This is a working application, not a mockup: real collection, real persistence, real authentication and local AI
inference without a hosted model token quota.

---

## Stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router), React 19, TypeScript |
| Styling | Tailwind CSS 3, shadcn/ui primitives, Lucide icons |
| Charts | Recharts |
| Database | Firebase Firestore (Admin SDK on the server) |
| Auth | Firebase Authentication — Google + email/password, exchanged for an HTTP-only session cookie |
| AI | Transformers.js with local Hugging Face ONNX weights; optional Google Gemini via REST |
| Data source | Google Trends "Trending Now" RSS feed (`trends.google.com/trending/rss?geo=XX`) |
| Hosting | Vercel (cron + serverless functions) or any Node host |
| Scheduling | Vercel Cron (paid 10-min cadence) or the included GitHub Actions workflow (free) |

---

## Features

- **Overview** — KPIs, activity/interest/category/country charts and the ranked trend table, all computed from
  stored data.
- **Today's Trends** — the current ranked list per country with save, generate-titles, history and detail actions.
- **Explore Keywords** — search and filter by country, category (including your own custom categories), status,
  date range, sort order and growth.
- **Keyword detail** — rank history sparkline, observation table, source news, related queries, AI insight and
  saved title sets.
- **AI Title Generator** — 10 titles per request with search intent, description, related keywords and a content
  angle; per-title relevance and TrendRadar's own quality score (explicitly *not* a Google ranking prediction).
- **Daily Content Ideas** — top 20 eligible keywords × 5 titles per day, persisted once and reused; manual
  regeneration and channel filters (Blog / YouTube / Social / News / Marketing).
- **Categories** — default taxonomy plus user-defined keyword categories.
- **Countries** — coverage per market, last run and last collection.
- **Saved Trends** — saved keywords and saved titles.
- **Trend History** — stored snapshots, run log (including failures) and observation counts.
- **AI Insights** — meaning, why it may be trending, audience, opportunity, formats and business angle.
- **Trend Alerts** — keyword/category/growth rules producing in-app notifications (optional email).
- **Reports** — summary plus CSV export of stored observations.
- **Settings** — profile, generation defaults, AI usage, storage backend and system status.

---

## Honest data policy

This matters and is enforced in the code, not just the copy:

- Google Trends RSS provides a **ranked list** and an **approximate traffic label** (`ht:approx_traffic`). It does
  **not** provide exact search volumes, CPC, difficulty scores, a per-query category, or related queries.
- TrendRadar never displays a number it did not collect. `rankIndex` is a derived 0–100 index from source rank;
  `growthPct` compares approximate traffic labels between observations. Both are labelled as derived.
- Trend classification needs at least **three** observations. Below that the UI shows **"Insufficient data"**.
- AI quality scores are TrendRadar heuristics. The UI states they are not Google ranking predictions.
- Local inference downloads public model weights from Hugging Face once and runs them on the app server. No Hugging Face inference token is needed.
- AI screens never show fabricated output when the local model cannot be loaded.
- No scraping of restricted interfaces, no CAPTCHA bypass, no rate-limit circumvention. Failures are logged and
  retried with backoff.

---

## Getting started

```bash
npm install
cp .env.example .env.local   # fill in what you have
npm run dev                  # http://127.0.0.1:3000
```

Local Qwen3 0.6B inference is the default for CPU compatibility. The first AI request downloads about 550 MB of
ONNX weights from Hugging Face into the local cache; larger model overrides may require several gigabytes. Later requests reuse the cached model and do not
consume hosted inference tokens. Speed depends on your CPU/GPU. The app uses local trend retrieval (top three
lexically relevant stored trends) to ground titles and insights without calling an embeddings service.
Local inference requires a persistent Node.js server; it is not suitable for Vercel serverless functions. For
serverless deployments, set `AI_PROVIDER=gemini` or host a dedicated inference service separately.

To use hosted Gemini instead, set `AI_PROVIDER=gemini` and provide `GEMINI_API_KEY`. Hosted requests use the
configured daily quota; local requests bypass that quota but retain per-minute request throttles.

Without Firebase credentials the app runs in **demo mode** using a local JSON store (`.data/trendradar.json`) and a
demo session, so you can try the whole UI immediately. A banner makes this explicit. Demo sessions are refused
automatically once Firebase Admin is configured.

### First data

Open **Overview** and press **Collect**, or:

```bash
curl -X POST http://127.0.0.1:3000/api/cron/collect
```

(In development the cron endpoints are open; in production they require `CRON_SECRET`.)

Trend statuses stay "Insufficient data" until a keyword has been seen three times — that is expected.

---

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_FIREBASE_API_KEY` | For real auth | Firebase web config |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | For real auth | Firebase web config |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | For real auth | Firebase web config |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | For real auth | Firebase web config |
| `FIREBASE_PROJECT_ID` | For real auth | Admin SDK |
| `FIREBASE_CLIENT_EMAIL` | For real auth | Admin SDK service account email |
| `FIREBASE_PRIVATE_KEY` | For real auth | Admin SDK private key (keep `\n` escapes; quoted) |
| `AI_PROVIDER` | No | Defaults to `local`; set to `gemini` to use hosted Gemini. |
| `HF_LOCAL_MODEL` | No | Defaults to `onnx-community/Qwen3-0.6B-ONNX`, downloaded and run locally by Transformers.js. No Hugging Face API token is needed. Use a larger compatible ONNX model on stronger hardware. |
| `GEMINI_API_KEY` | Optional | Google AI Studio key, server-side only; used only when `AI_PROVIDER=gemini`. Users can also add their own key in Settings. |
| `GEMINI_MODEL` | No | Defaults to `gemini-3.8-flash`; used only when `AI_PROVIDER=gemini`. |
| `CRON_SECRET` | Production | Bearer secret for `/api/cron/*` |
| `TRENDRADAR_COLLECT_GEOS` | No | Comma-separated geo codes, default `IN,US,GB,AE` |
| `TRENDRADAR_AI_DAILY_LIMIT` | No | Per-user daily AI request cap, default `40` |
| `RESEND_API_KEY` | No | Enables alert emails |
| `ALERT_FROM_EMAIL` | No | Verified sender for alert emails |
| `TRENDRADAR_DATA_DIR` | No | Local store directory override |

Never expose `FIREBASE_PRIVATE_KEY`, `GEMINI_API_KEY`, `CRON_SECRET` or `RESEND_API_KEY` to the browser.

### Per-user Gemini keys

When `AI_PROVIDER=gemini`, users can paste a Gemini API key in **Settings → AI provider**. The key is:

- verified against Google's models endpoint before it is stored (so a broken key is rejected immediately),
- kept server-side in Firestore (`aiCredentials/{userId}`, readable only by the Admin SDK) or the local file
  store in demo mode,
- never returned to the browser — the UI only ever shows a masked hint such as `AIza…9f2c`,
- used ahead of the deployment's `GEMINI_API_KEY`, and removable at any time.

The provided card links to Google AI Studio where a free key can be created. Keys are not encrypted at rest in
Firestore; restrict project access accordingly. In demo mode the key is written to `.data/trendradar.json`, which
is gitignored — use Firestore for anything beyond local testing.

---

## Firebase setup

1. Create a Firebase project, enable **Authentication → Google** and **Email/Password**.
2. Create a **Firestore** database (production mode).
3. Create a service account (Project settings → Service accounts → Generate new private key) and copy its
   `project_id`, `client_email` and `private_key` into the env vars above.
4. Add your deployment domain (and `localhost`) under **Authentication → Settings → Authorized domains**.
5. Deploy security rules and indexes:

```bash
firebase deploy --only firestore:rules,firestore:indexes
```

`firestore.rules` (included) makes market data readable to signed-in users and keeps every user-owned collection
(`savedTrends`, `savedTitles`, `titleSets`, `insights`, `alerts`, `notifications`, `settings`, `usage`,
`customCategories`) scoped to its owner. All writes to market data happen server-side with the Admin SDK, which
bypasses rules, so clients cannot mutate shared trends.

Queries are written to avoid composite indexes; `firestore.indexes.json` is intentionally empty.

---

## Auth model

Sign-in happens client-side with the Firebase SDK. The ID token is POSTed to `/api/auth/session`, which verifies it
and sets an **HTTP-only** cookie (`tr_session`). Server components and API routes read the cookie via the Admin
SDK. There is no middleware because `firebase-admin` is not edge-safe; `(app)/layout.tsx` calls `requireUser()`.

Demo mode uses a `d:` session prefix and is only accepted when Firebase Admin is **not** configured.

---

## Scheduling collection

Collection is designed for every 10 minutes, subject to free-tier limits.

**Vercel Cron** (`vercel.json`):

- `/api/cron/collect` — `*/10 * * * *`. On Vercel's Hobby plan cron jobs run at most once per day, so the 10-minute
  schedule requires a Pro plan; Vercel sends `Authorization: Bearer $CRON_SECRET` automatically.
- `/api/cron/daily-ideas` — `0 3 * * *`, generates the day's content ideas once.

**GitHub Actions (free alternative)** — `.github/workflows/collect.yml` calls your deployment every 10 minutes.
Add repository secrets `APP_URL` (e.g. `https://your-app.vercel.app`) and `CRON_SECRET`, and note that GitHub
schedules can be delayed by a few minutes under load.

Both paths are idempotent: a run that finds the same keywords updates existing trend documents instead of
duplicating them.

---

## API routes

| Route | Method | Purpose |
| --- | --- | --- |
| `/api/auth/session` | POST, DELETE | Exchange ID token / sign out |
| `/api/auth/demo` | POST | Demo session (only without Admin credentials) |
| `/api/trends` | GET | Filtered trend list |
| `/api/collect` | POST | Signed-in one-off collection |
| `/api/cron/collect` | GET/POST | Scheduled collection (secret) |
| `/api/cron/daily-ideas` | GET/POST | Daily content ideas job (secret) |
| `/api/titles` | POST | Generate a title set |
| `/api/titles/save` | GET/POST/DELETE | Saved titles |
| `/api/insights` | GET/POST | Trend insights |
| `/api/content-ideas` | GET/POST | Daily ideas |
| `/api/saved` | GET/POST/DELETE | Saved keywords |
| `/api/alerts` | GET/POST/PATCH/DELETE | Alert rules |
| `/api/categories` | GET/POST/DELETE | Custom categories |
| `/api/settings` | GET/PUT | User settings |
| `/api/reports/export` | GET | CSV export |
| `/api/health` | GET | Health probe |

---

## Deploying to Vercel

1. Push the repository to GitHub.
2. Import it in Vercel (framework preset: Next.js — no build overrides needed).
3. Add the environment variables above; set `FIREBASE_PRIVATE_KEY` with real newlines (`\n`) preserved.
4. Deploy. Then run one collection from the deployed app and confirm the Overview KPIs populate.
5. Add the Vercel domain to Firebase authorized domains so Google sign-in works.

### Notes and limitations

- Multi-country collection multiplies function invocations. Default to `IN,US,GB,AE`; narrow it if you are near
  free-tier limits.
- The local JSON store is for development only — Vercel's filesystem is ephemeral, so production needs Firestore.
- No email provider means alerts stay in-app; the UI says so rather than implying delivery.
- The Firebase client SDK is only loaded for the sign-in form; all data access is server-side.

---

## Scripts

```bash
npm run dev        # development server
npm run build      # production build
npm run start      # run the production build
npm run typecheck  # tsc --noEmit
npm run lint       # eslint
```
