# MySivi Meta Ad Library Analyzer

n8n workflow that scrapes MySivi’s active India Meta ads (library sort = impressions proxy), dedupes by video asset, analyses the top eight unique videos with Gemini, and ranks creatives with a 50/50 market + creative score. Output is an HTML report and JSON.

**Walkthrough:** [Loom recording](https://www.loom.com/share/eeaff38e48a6466a8b886c1dbdcef744)

## Submission artifacts

| Item | Location |
|------|----------|
| Workflow (import) | [`workflow/mysivi_ad_analyzer.json`](workflow/mysivi_ad_analyzer.json) |
| Report (PDF) | [`report/mysivi_ad_analysis_report.pdf`](report/mysivi_ad_analysis_report.pdf) |
| Full results | [`report/mysivi_ad_analysis_results.json`](report/mysivi_ad_analysis_results.json) |

Reference run: **8/8** video creatives analysed (n8n execution #14). PDF matches the HTML report in `report/`.

## Run it in n8n

1. Import `workflow/mysivi_ad_analyzer.json` (built-in nodes only).
2. Create and assign credentials:
   - **Apify Facebook Ads Scrape** — Header Auth, name `Authorization`, value `Bearer <Apify token>`.
   - **Analyze video Gemini** — Google Gemini (PaLM) API key.
3. Open **Workflow Config1** if you want to change defaults (`results_limit` 30, `max_creatives_to_analyze` 8, model `models/gemini-3.5-flash-lite`).
4. **Execute workflow** (Manual Trigger). Typical runtime **~5–10 minutes**.
5. Output: download HTML from **Report HTML file**, or use the JSON fields on **Build HTML report**.

The Set node is named **Workflow Config1**; Code nodes reference that name after import.

## How “best” is scored

**Market score** (all deduped video creatives): 50% library rank in the scrape, 25% how many ads reuse the same video, 25% days running (min–max normalised). Top eight unique videos by market score go to Gemini.

**Creative score** (Gemini only): weighted average of hook, clarity, offer, CTA, and local fit (1–10), scaled to 0–1.

**Final score** (winner): `0.5 × market_score + 0.5 × creative_score` among successfully analysed videos. Meta does not expose real impressions for this view; sort rank is a proxy.

## Repository

```
code/                 # Code node source (mirrored in workflow/*_n8n.js)
workflow/             # Import JSON + n8n copies of code
report/               # PDF, HTML, JSON from the reference run
samples/              # Apify sample dataset + optional Gemini notes
prompts/              # Analysis prompt reference
```

Assignment specification (internal): [`CURSOR_BRIEF.md`](CURSOR_BRIEF.md).

## Limitations

- Video CDN URLs expire; scrape immediately before analysis.
- Image-only ads are not Gemini-analysed (`skipped`).
- Apify or Gemini can fail intermittently; re-run the workflow.
- Ad claims in the report come from Gemini transcription, not verified spend or performance data.

To regenerate the import file after editing the canvas: `python workflow/sanitize_export.py <workflow_export.json> workflow/mysivi_ad_analyzer.json`