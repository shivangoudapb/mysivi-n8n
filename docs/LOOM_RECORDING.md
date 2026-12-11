# Loom recording guide (5–8 minutes)

Record **screen + mic**. Suggested order: problem → data → workflow → scoring → demo → results → limits.

## Before you hit record

- n8n open on **MySivi Ad Library Analyzer** (`nfwK8bTKcPIW4bMe`), workflow **not** in execution.
- Browser tab: `report/mysivi_ad_analysis_report.html` (local file) ready to scroll.
- Optional: Meta Ad Library URL from Config (same query as workflow) in another tab.
- Close unrelated tabs/notifications.

---

## Segment 1 — Problem (45–60 sec)

**Show:** Brief or a slide, or just face + n8n canvas zoomed out.

**Say (your words):**

- MySivi asked: find the “best” active ad from the public Ad Library.
- The brief doesn’t define best; Meta doesn’t show real impressions for this India view—only sort order, dates, copy, and video.
- So you defined **best** as a **hybrid**: library rank + duplication + longevity (market proxy) **plus** Gemini creative rubric on the video.

---

## Segment 2 — What you found in the data (45–60 sec)

**Show:** `samples/apify_dataset_top50.json` in editor *or* **Dedupe creatives** output from a past execution (dedupe_stats on first item): many rows, fewer unique videos.

**Say:**

- One “ad” can have multiple cards; same video is reused across ads (`xpv_asset_id` in the video URL).
- You scrape ~30 ads, collapse to **unique video creatives**, analyse top **8** by market score.
- Catalog `{{product` ads excluded from dedupe.

---

## Segment 3 — Workflow walkthrough (2–2.5 min)

**Show:** Pan the n8n canvas left → right, click nodes briefly (don’t read every field).

| Node / group | What to say |
|--------------|-------------|
| **Workflow Config1** | URL, limit 30, max 8 for Gemini, weights 50/50. |
| **Apify Facebook Ads Scrape** | Sync Apify actor; Header Auth—no keys on canvas. |
| **Clean and enrich ads** | Rank, languages, expand cards, one row per media. |
| **Dedupe creatives** | Group by asset id; market score; pick top 8 videos. |
| **Gemini analysis** group | Loop: download MP4 → Gemini video analyse → parse JSON → 5s wait. |
| **Score and rank** | Merge all parses; hybrid `final_score`; winner flag. |
| **Build HTML report** + **Report HTML file** | HTML + downloadable file for PDF. |

**Say:** Built with **built-in nodes only** so it imports on n8n Cloud after relinking Apify + Gemini credentials.

---

## Segment 4 — Scoring (45 sec)

**Show:** Config weights *or* README “How best is defined” *or* one row in `report/mysivi_ad_analysis_results.json` with `market_score`, `creative_score`, `final_score`.

**Say:**

- Market: best rank in scrape, how many ads share the video, days running.
- Creative: Gemini 1–10 on hook, clarity, offer, CTA, local fit—weighted.
- If market leader ≠ creative leader, `score_disagreement`—good discussion point.

---

## Segment 5 — Live or recorded run (optional 60–90 sec)

**Option A (if you run live):** Manual Trigger → executions list → open success → show **8** Parse nodes OK → **Report HTML file** download.

**Option B (faster):** “I already ran this; execution 14 was 8/8 analysed” and show **Executions** list with success timestamps.

**Say:** Full run ~5–10 minutes; Gemini can occasionally return service unavailable (you re-run).

---

## Segment 6 — Results (1.5–2 min)

**Show:** Scroll `report/mysivi_ad_analysis_report.html`:

1. Summary line (ads, creatives, analysed count).
2. **Winner** — hook / body / CTA / why it won.
3. **Runner-up** (if present).
4. Ranking table.
5. **Patterns (this run)** — read 1–2 bullets aloud.
6. **Limitations** — sample size, proxies, transcription, unverified claims.

**Say:** PDF is this HTML printed; JSON in `report/` for transparency.

---

## Segment 7 — Close (20 sec)

**Say:**

- With Ads Manager you’d validate against spend/CPA; this is the best honest approach with public library data.
- Thanks / open to questions.

---

## What reviewers want to see

- You **understand tradeoffs**, not just a working automation.
- **Credentials** are external to the JSON export.
- **One clear winner** and **why** the method is defensible.