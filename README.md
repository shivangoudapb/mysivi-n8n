# MySivi Meta Ad Library Analyzer (n8n)

Automated take-home workflow: scrape MySivi’s India Meta Ad Library (impressions-sorted proxy), clean and dedupe video creatives, analyse top videos with **Google Gemini**, hybrid-score market + creative signals, and export an **HTML report** + **JSON** results.

Full product spec: [`CURSOR_BRIEF.md`](CURSOR_BRIEF.md).

## What you need

| Credential | Type in n8n | Used for |
|------------|-------------|----------|
| Apify API token | **Header Auth** — Name: `Authorization`, Value: `Bearer <your_apify_token>` | `Apify Facebook Ads Scrape` HTTP node |
| Google Gemini API key | **Google Gemini(PaLM) API** | `Analyze video Gemini` node |

No secrets belong in the repo. Use `.env` locally only for your own tooling; n8n stores credentials in its credential vault.

## Import (n8n Cloud or self-hosted)

1. Import [`workflow/mysivi_ad_analyzer.json`](workflow/mysivi_ad_analyzer.json) (**built-in nodes only**: Manual Trigger, Set, HTTP Request, Code, Filter, Split In Batches, Wait, Google Gemini, Convert to File).
2. Re-link credentials on:
   - **Apify Facebook Ads Scrape** → Header Auth (Apify)
   - **Analyze video Gemini** → Google Gemini API
3. Open **Workflow Config1** and adjust if needed:
   - `results_limit` (default **30**)
   - `max_creatives_to_analyze` (default **8**)
   - `gemini_model` (live instance uses **`models/gemini-3.5-flash-lite`** on the Gemini node)
4. **Execute workflow** with **Manual Trigger** (expect ~5–10 minutes for 8 videos: Apify + downloads + Gemini + 5s wait between videos).
5. Download output:
   - **Report HTML file** node → `mysivi_ad_analysis_report.html`
   - Or copy `report_html` / `results_json` from **Build HTML report** node output

To refresh the export JSON after canvas edits:

```bash
python workflow/sanitize_export.py <path_to_mcp_workflow_json> workflow/mysivi_ad_analyzer.json
```

## Repo layout

| Path | Purpose |
|------|---------|
| `code/*.js` | Source of truth for Code node logic (stages 2–7) |
| `workflow/*_n8n.js` | Copies pushed into n8n via MCP |
| `workflow/mysivi_ad_analyzer.json` | Importable workflow (no credential IDs) |
| `samples/apify_dataset_top50.json` | Offline sample for validation |
| `report/` | Example HTML/JSON from a successful run |

## How “best” is defined

- **Market score** (0–1): library sort rank proxy, how many ads reuse the video, days running (weights in Config).
- **Creative score** (0–1): Gemini rubric (hook, clarity, offer, CTA, local fit).
- **Final score**: 50% market + 50% creative among **analysed video** creatives only.

Meta does **not** expose real impressions for these India library results; Ad Library order is a **proxy**.

## Verified runs (local instance)

Document full end-to-end runs here for submission:

| Execution ID | Date (UTC) | Notes |
|--------------|------------|--------|
| **14** | 2026-12-11 | 8/8 Gemini OK — first full hybrid run |
| **15** | 2026-12-11 | 5/8 (2× Gemini “service unavailable”, 1× parse) — Patterns UI tested |
| **report/** | 2026-12-11 | **PDF source**: exec **14** (8/8) + Patterns section patched via `workflow/patch_report_insights.py` |

Re-run twice more and add rows before submission if the brief requires three clean runs.

## Limitations (honest)

- **Video URLs expire** — always scrape before download; stale URLs → download failure.
- **No image-only Gemini path** — non-video creatives get `gemini_status: skipped`.
- **No parse retry loop** — invalid JSON is marked `parse_failed` (Gemini usually returns fenced JSON).
- **Apify sync** can return empty items intermittently; re-execute.
- **Gemini** may mis-transcribe audio; claims in the report are model-reported, not verified.
- Config node is named **`Workflow Config1`** (import quirk); all Code nodes reference that name.

## Loom outline (5–8 minutes)

1. **Problem** — “Best ad” is undefined; library gives rank/dates/copy/video, not spend or impressions.
2. **Data reality** — ~30 ads → dozens of rows → **N video creatives** via `xpv_asset_id` dedupe.
3. **Walkthrough** — scrape → clean → dedupe → loop (download + Gemini) → score → HTML report.
4. **Scoring** — why 50/50 hybrid; market vs creative disagreement (see `score_disagreement` in JSON).
5. **Demo** — live or recorded manual run; show winner, runner-up, patterns section.
6. **Limitations** — sample size, proxies, transcription, what you’d do with Ads Manager data.

## PDF for submission

Included: [`report/mysivi_ad_analysis_report.pdf`](report/mysivi_ad_analysis_report.pdf) (generated from the HTML via Edge headless print; same content and styling as the HTML).

To regenerate locally:

```cmd
"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe" --headless --disable-gpu --no-pdf-header-footer --print-to-pdf="C:\full\path\report\mysivi_ad_analysis_report.pdf" "file:///C:/full/path/report/mysivi_ad_analysis_report.html"
```

Or open the HTML in Chrome/Edge → **Print → Save as PDF** (margins: default; enable **Background graphics** if colors look flat).