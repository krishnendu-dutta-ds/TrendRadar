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
| AI | Transformers.js with local Hugging Face ONNX weights (local only — no hosted provider) |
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
Local inference requires a persistent Node.js server; it is not suitable for Vercel serverless functions. Run the
app on a machine or container that stays up, or host a dedicated inference service separately. There is no hosted
AI fallback: the app never calls Gemini or any other model API, and no API key is needed.

The model each user picks is stored in Firestore (`aiConfig/{userId}`) from **Settings → Local AI model** and is
resolved server-side before every generation. Per-minute request throttles still apply.

Without Firebase credentials the app runs in **demo mode** using a local JSON store (`.data/trendradar.json`) and a
demo session, so you can try the whole UI immediately. A banner makes this explicit. Demo sessions are refused
automatically once Firebase Admin is configured.

### Daily top searches and projections

Every hourly collection merges into `dailyTop/{geo}_{YYYY-MM-DD}` in Firestore (or the local store in demo mode).
Each document keeps the day's UTC hours that contributed and the top 20 keywords with their best rank, latest
rank, appearance count, category and the source's approximate traffic label.

The dashboard's **Daily top searches and next-day movers** card reads those documents. Once at least one earlier
day exists, `src/lib/prediction.ts` ranks likely movers from three stored facts only — today's best feed position,
how many of today's hourly collections the keyword appeared in, and its best-rank change against the most recent
stored day — and shows a confidence label. It is explicitly a projection from TrendRadar's own observations, not a
Google forecast, and it stays empty (with an explanation) until enough history exists. Each projection links to
the title generator, which uses the stored trend context for that keyword.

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
| `HF_LOCAL_MODEL` | No | Default local model: `onnx-community/Qwen3-0.6B-ONNX`, downloaded and run by Transformers.js. No Hugging Face API token is needed. Users can override it in Settings; the override is stored in Firestore. |
| `CRON_SECRET` | Production | Bearer secret for `/api/cron/*` |
| `TRENDRADAR_COLLECT_GEOS` | No | Comma-separated geo codes, default `IN,US,GB,AE` |
| `TRENDRADAR_AI_DAILY_LIMIT` | No | Per-user daily AI request cap, default `40` |
| `RESEND_API_KEY` | No | Enables alert emails |
| `ALERT_FROM_EMAIL` | No | Verified sender for alert emails |
| `TRENDRADAR_DATA_DIR` | No | Local store directory override |

Never expose `FIREBASE_PRIVATE_KEY`, `CRON_SECRET` or `RESEND_API_KEY` to the browser.

### Per-user local model

All generation is local. **Settings → Local AI model** lets each user pick the Hugging Face model id used for their
requests:

- stored in Firestore (`aiConfig/{userId}`) and read by the server before every generation,
- falls back to `HF_LOCAL_MODEL` until the user saves their own,
- removable at any time with **Use default**.

The model is loaded with transformers.js on this server (CPU, ONNX). The first generation after a change downloads
the weights; later requests reuse the loaded pipeline. No key or token is stored, because none is needed. In demo
mode the choice is written to `.data/trendradar.json`, which is gitignored.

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

Collection runs hourly, around the clock, and each run updates a date-wise record of the day's top searches.

**Vercel Cron** (`vercel.json`):

- `/api/cron/collect` — `0 * * * *` (top of every hour). On Vercel's Hobby plan cron jobs run at most once per day, so
  hourly collection requires a Pro plan; Vercel sends `Authorization: Bearer $CRON_SECRET` automatically.
- `/api/cron/daily-ideas` — `0 3 * * *`, generates the day's content ideas once.

**GitHub Actions (free alternative)** — `.github/workflows/collect.yml` calls your deployment every hour.
Add repository secrets `APP_URL` (e.g. `https://your-app.vercel.app`) and `CRON_SECRET`, and note that GitHub
schedules can be delayed by a few minutes under load. The workflow accepts `APP_URL` with or without a trailing
slash, or without the `https://` prefix.

If the run fails within a few seconds, the job log names the side to fix:

| Log line | Fix |
| --- | --- |
| `APP_URL repository secret is not set` / `CRON_SECRET repository secret is not set` | Add the secret under **Settings → Secrets and variables → Actions**. |
| `HTTP 401` with `"hint": "CRON_SECRET is not set on this deployment…"` | Add `CRON_SECRET` in **Vercel → Project Settings → Environment Variables**, then redeploy. |
| `HTTP 401` with `"hint": "The bearer token does not match…"` | The two values differ. Copy the Vercel value into the GitHub secret. |
| `HTTP 401` returning a Vercel login page (`Authentication required`) | Deployment Protection is on. Create a **Protection Bypass for Automation** secret in Vercel and add it as the repository secret `VERCEL_PROTECTION_BYPASS`. |
| `Could not reach …` | `APP_URL` is not the deployed URL (no localhost, no preview URL). |

If the deployment is protected, set `VERCEL_PROTECTION_BYPASS`; the workflow then sends
`x-vercel-protection-bypass` with the request. You can also start a run manually from the Actions tab and
override the URL in the **Run workflow** form.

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
