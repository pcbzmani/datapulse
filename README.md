# DataPulse — Daily AI & Data Engineering Brief

A calm, mobile-first morning news brief and automated HTML newsletter covering **OpenAI**, **Anthropic Claude**, **Google Gemini**, **Databricks**, **Snowflake**, **Neo4j & Graph**, and **Data Engineering Blogs** — designed for effortless one-thumb reading on mobile and desktop.

- **GitHub Pages:** https://pcbzmani.github.io/datapulse/
- **Netlify Mirror:** https://datapulse-brief.netlify.app/
- **Morning Newsletter Preview:** `./data/newsletter-latest.html` (generated daily)

---

## Features

- **Morning Executive Brief:** 3–5 scannable takeaways across frontier AI labs, lakehouse/data clouds, knowledge graphs, and data engineering craft, paired with date-window filters (`Latest`, `3 Days`, `7 Days`, `All`).
- **Interconnections Spotlight:** Automatically detects cross-vendor threads (e.g., *Agents & MCP*, *Lakehouse & Iceberg*, *GraphRAG & Knowledge Graphs*, *AI Models & Reasoning*, *Enterprise Data Cloud*) linking stories from different ecosystems—with one-tap jump-to-story highlighting.
- **1-Tap Google AI Mode Follow-Ups:** Every story card opens a clean drawer with 4 engineering follow-up chips, custom question input, direct **Ask in Google AI Mode** (`https://www.google.com/search?udm=50&q=...`) launch, **Open in Gemini**, and clipboard prompt copying.
- **Zero-Dependency Python Pipeline:** Stdlib-only RSS/Atom ingestion (`pipeline/fetch_and_summarize.py`) with balanced 7-topic curation, rolling 14-day retention, optional Google Gemini API enrichment, and a smart zero-key deterministic fallback.
- **Automated Morning Email Newsletter:** `pipeline/send_newsletter.py` renders a responsive, table-safe HTML email preview (`public/data/newsletter-latest.html`) and optionally delivers every morning at **6:00 AM Doha (03:00 UTC)** via **Resend API** or **SMTP (Gmail App Password)**.
- **Mobile-First Editorial UI:** Static Light & Dark modes (`dp_theme`), swipeable topic filter pills, Saved reading list & Read tracking (`localStorage`), native Web Share support, and a fixed mobile bottom tab bar (`Brief`, `Feed`, `Connections`, `Saved`).

---

## Architecture

```text
GitHub Actions (03:00 UTC / 06:00 AM Doha daily)
  ├── pipeline/fetch_and_summarize.py   (Python 3.12 stdlib-only)
  │     ├── Fetches 18 RSS/Atom feeds across 7 AI & Data topics
  │     ├── Deduplicates, balances coverage, retains 14-day rolling window
  │     ├── Enriches via Gemini API (optional) or deterministic NLP fallback
  │     └── Atomically writes public/data/brief.json
  ├── pipeline/send_newsletter.py       (Python 3.12 stdlib-only)
  │     ├── Renders responsive HTML to public/data/newsletter-latest.html
  │     └── Optionally delivers via Resend API or SMTP
  └── Vite 6 + React 18 + Tailwind CSS v4 static build
        ├── GitHub Pages (/datapulse/)
        └── Netlify (/)
```

---

## Setting Up GitHub Secrets (Optional Enrichment & Email Delivery)

DataPulse works **out of the box with zero API keys** in deterministic mode. To enable Gemini AI summaries and morning email delivery, go to your GitHub repository → **Settings → Secrets and variables → Actions → New repository secret**:

### 1. Optional AI Enrichment (Google Gemini)
| Secret | Required | Description |
| --- | --- | --- |
| `GEMINI_API_KEY` | Optional | Google AI Studio API key (passed via `x-goog-api-key` header) |
| `GEMINI_MODEL` | Optional | Model override (defaults to fallback chain: `gemini-2.5-flash-lite` → `gemini-2.5-flash` → `gemini-2.0-flash`) |

### 2. Optional Morning Email Delivery (Pick Option A or Option B)

**Option A — Gmail SMTP (App Password):**
1. Enable 2-Step Verification on your Google account and generate an [App Password](https://myaccount.google.com/apppasswords).
2. Add these GitHub Actions secrets:
   - `SMTP_USER`: Your Gmail address (e.g. `you@gmail.com`)
   - `SMTP_PASS`: Your 16-character Gmail App Password
   - `NEWSLETTER_TO`: Recipient email(s), comma-separated
   - `SMTP_HOST` *(optional, defaults to `smtp.gmail.com`)*
   - `SMTP_PORT` *(optional, defaults to `587`)*

**Option B — Resend API:**
1. Create an API key at [resend.com](https://resend.com).
2. Add these GitHub Actions secrets:
   - `RESEND_API_KEY`: Your Resend API key
   - `NEWSLETTER_TO`: Recipient email(s), comma-separated
   - `NEWSLETTER_FROM` *(optional, e.g. `DataPulse Brief <brief@yourdomain.com>`)*

### 3. Optional Netlify Rebuild Trigger
- `NETLIFY_BUILD_HOOK`: Paste a Netlify Build Hook URL to rebuild the Netlify mirror automatically after each morning's brief commit.

---

## Local Development

```bash
# Install frontend dependencies
npm install

# Run the live RSS ingestion pipeline (stdlib-only Python 3.12+)
python pipeline/fetch_and_summarize.py

# Render the HTML newsletter preview without sending email
python pipeline/send_newsletter.py --dry-run

# Start Vite dev server
npm run dev

# Type-check and build for production
npx tsc --noEmit
npm run build
```

---

## Author

Built by **Manikandan Muthiah** — [manikandanmuthiah.com](https://manikandanmuthiah.com/) ([Netlify Mirror](https://manikandanmuthiah.netlify.app/)).
