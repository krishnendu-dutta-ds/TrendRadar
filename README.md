# TrendRadar

**Know what's trending. Before everyone else.**

TrendRadar answers one question every day: *what is the world searching for right now, and what should I publish
about it?*

It collects Google Trends "Trending Now" feeds around the clock, combines them into one worldwide view, sorts the
keywords into categories, and turns the strongest ones into YouTube titles and keywords with an AI model that runs
on your own machine.

---

## The idea

Trends move fast and they are scattered. A search can be rising in one country and already peaking in another; a
keyword can look big in one feed and ordinary everywhere else. Picking tomorrow's content from a single country
list is guesswork.

TrendRadar is built around three ideas:

1. **Look everywhere, rank once.** Google publishes trending searches per country, not as one global list.
   TrendRadar reads every supported country feed and merges them into a single worldwide ranking, so the top of
   the list is what is trending broadly — not just in one market.
2. **Show the evidence, never filler.** Every rank, count and category comes from a stored collection. When there
   is not enough history to say something, the app says "Insufficient data" instead of inventing a trend.
3. **Turn a search into something publishable.** For any trending keyword you can generate YouTube titles and
   related keywords, save them, and keep them next to the trend as it moves.

## Who it is for

- Creators and channel owners deciding what to publish next.
- SEO and content teams scanning for timely topics.
- Small businesses and marketers who want a daily shortlist without a research team.
- Anyone curious about what is genuinely breaking out worldwide.

---

## How you use it

### 1. Open the Overview

The Overview opens on **Worldwide** by default. It shows the combined top searches from every collected country
feed, all ten categories with their keyword counts, and how many countries each keyword is trending in.

Switch the country selector to a single market (India, United States, United Kingdom, and so on) when you need a
local answer instead of the global one. Your choice stays in the link, so you can share the exact view.

### 2. Read the list

The worldwide table is a keyword shortlist. For each search you see:

- its combined rank, built from how many country feeds carried it, then its best position in any one feed;
- the category it falls into;
- the countries and flags where it is trending;
- the trend status (emerging, rising, accelerating, peaking, stable, declining);
- the source's approximate traffic label.

The table shows the top 100. Pick a category above the table to see that category's worldwide top 100, or use the
search box to filter by keyword.

### 3. Generate a title and keywords

Each row has a **Generate top 3 titles** action at the top of the table, or a **Generate title** link per keyword.
The app writes YouTube titles for the highest-ranked keywords that do not have one yet, saves them, and shows them
in the table together with related search keywords.

Because titles are generated on your own machine, expect roughly 15–30 seconds per keyword. Generated titles are
stored and reused, so you only pay that time once per keyword; the next visit shows them immediately. The table
also counts how many keywords already have a title.

### 4. Go deeper when a keyword matters

Open any keyword to see its rank history, the headlines behind it, related searches and an AI explanation of why
it may be trending and who it serves. Save it, generate a full set of 10 title options with a content angle, or
build a YouTube description, tags and hashtags from a chosen title.

### 5. Keep a daily rhythm

Open **Daily Content Ideas** for today's prepared ideas, **History** for what has been collected and when, and
**Reports** for a summary you can export. Alerts let you flag keywords, categories or growth thresholds and get
notified in the app when they appear.

---

## Worldwide by default

Google does not publish a single global trending feed, so "worldwide" in TrendRadar means **every supported
country feed, combined**. The hourly collection now reads every country in the supported list by default and
merges the results, which is what fills the Worldwide view.

The merge is deliberate: a keyword trending in many countries outranks a keyword that is only high in one. That is
the "worldwide dominating" signal — the searches most likely to travel across markets, and therefore the safest
basis for a title aimed at an international audience.

Collection covers every supported market by default. When you want a local answer, pick a country from the selector
on any page; the worldwide list stays available in the same menu.

## Categories

Every stored keyword is placed in one of ten categories by TrendRadar's own keyword classifier: Technology,
Artificial Intelligence, Business, Finance, Education, Entertainment, Sports, Gaming, Health, and General for
queries that match nothing specific. The Categories page lists all of them, including categories with no matches
yet, and shows each one's share of the worldwide list. You can also create custom categories that group keywords by
your own terms.

## AI titles and keywords

The title generator is local-only. It runs a small open model on the machine that serves the app: no API key, no
hosted provider, and no per-request bill. It writes:

- YouTube titles that must contain the search keyword verbatim;
- a short content opportunity and a differentiating angle;
- related search keywords you can use for tags and descriptions.

Titles that ignore the keyword, or that invent a year the trend never mentioned, are discarded rather than shown.
Quality scores are TrendRadar's own editorial estimate — not a prediction of views, virality or ranking.

You can select a different local model in **Settings**; the choice is remembered per user.

## What the numbers mean

- The source publishes a ranked list and an approximate traffic label, not exact search volume. TrendRadar never
  shows a number it did not collect.
- The popularity index and growth percentages are derived from the source's rank and traffic label, and are
  labelled as derived.
- A trend needs at least three observations before TrendRadar assigns an emerging/rising/peaking status. Until
  then it shows "Insufficient data".
- The next-day movers card is a projection from stored position, consistency and rank change. It is explicitly
  not a Google forecast.
- When a model or a feed fails, the app says so instead of filling the gap with placeholder content.

## Run it

```bash
npm install
npm run dev
```

Open the URL printed in the terminal, sign in, and press **Collect** on the Overview if no trends are stored yet.
The first AI request downloads the model once (about 550 MB); later requests reuse it.

Collection runs only when you choose **Collect now** on the Overview page. No scheduled collection or
content-idea jobs run automatically.

## Retention and exports

Trend observations, collection snapshots and run logs, daily metrics, daily top searches, and generated content
ideas are retained for 30 days. The app prunes expired records during collection; Firestore TTL policies handle
cleanup between collections and exports (Firestore may take up to 24 hours after expiry to delete a document). Deploy the
policies with `firebase deploy --only firestore` after selecting your Firebase project.

On Reports, export observations as CSV or Excel (`.xlsx`) for one date or any date range within the last 30 days.

## Good to know

- Local AI needs a machine that stays on while you generate. It is intentionally not a hosted model.
- Without sign-in credentials configured, the app opens in demo mode with a local sample store so you can explore
  the whole interface.
- Coverage grows with each run. A brand-new install starts empty and fills in as collections complete.
