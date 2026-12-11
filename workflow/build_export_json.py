"""Legacy partial export (stages 1–3 only).

For full workflow import use workflow/mysivi_ad_analyzer.json from:
  python workflow/sanitize_export.py <mcp_get_workflow_details.json> workflow/mysivi_ad_analyzer.json
"""
import json
import pathlib

root = pathlib.Path(__file__).resolve().parent.parent
clean = "\n".join((root / "code/clean_ads.js").read_text(encoding="utf-8").splitlines()[1:])
dedupe = "\n".join((root / "code/dedupe_creatives.js").read_text(encoding="utf-8").splitlines()[1:])

# Skeleton matching n8n export format (credentials as empty refs for re-link).
workflow = {
    "name": "MySivi Ad Library Analyzer",
    "nodes": [
        {
            "parameters": {},
            "id": "manual-trigger",
            "name": "Manual Trigger",
            "type": "n8n-nodes-base.manualTrigger",
            "typeVersion": 1,
            "position": [0, 0],
        },
        {
            "parameters": {
                "mode": "manual",
                "assignments": {
                    "assignments": [
                        {
                            "id": "cfg1",
                            "name": "ad_library_url",
                            "type": "string",
                            "value": "https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=IN&is_targeted_country=false&media_type=all&q=%22MySivi%22&search_type=keyword_exact_phrase&sort_data[mode]=total_impressions&sort_data[direction]=desc",
                        },
                        {"id": "cfg2", "name": "results_limit", "type": "number", "value": 30},
                        {"id": "cfg3", "name": "max_creatives_to_analyze", "type": "number", "value": 8},
                        {
                            "id": "cfg4",
                            "name": "scrape_date",
                            "type": "string",
                            "value": "={{ $now.toFormat(\"yyyy-MM-dd\") }}",
                        },
                        {"id": "cfg5", "name": "gemini_model", "type": "string", "value": "gemini-3.5-flash-lite"},
                        {
                            "id": "cfg6",
                            "name": "weights",
                            "type": "object",
                            "value": "={{ { market: 0.5, creative: 0.5 } }}",
                        },
                        {
                            "id": "cfg7",
                            "name": "market_weights",
                            "type": "object",
                            "value": "={{ { best_rank: 0.5, ad_count: 0.25, longevity: 0.25 } }}",
                        },
                        {
                            "id": "cfg8",
                            "name": "creative_weights",
                            "type": "object",
                            "value": "={{ { hook: 0.30, clarity: 0.20, offer: 0.15, cta: 0.15, local_fit: 0.20 } }}",
                        },
                    ]
                },
            },
            "id": "workflow-config",
            "name": "Workflow Config",
            "type": "n8n-nodes-base.set",
            "typeVersion": 3.5,
            "position": [280, 0],
        },
        {
            "parameters": {
                "method": "POST",
                "url": "https://api.apify.com/v2/acts/apify~facebook-ads-scraper/run-sync-get-dataset-items",
                "authentication": "genericCredentialType",
                "genericAuthType": "httpHeaderAuth",
                "sendQuery": True,
                "queryParameters": {
                    "parameters": [
                        {"name": "timeout", "value": "300"},
                        {"name": "memory", "value": "1024"},
                    ]
                },
                "sendBody": True,
                "specifyBody": "json",
                "jsonBody": "={{ { startUrls: [{ url: $(\"Workflow Config\").first().json.ad_library_url }], resultsLimit: $(\"Workflow Config\").first().json.results_limit, isDetailsPerAd: false, includeAboutPage: false, onlyTotal: false, enrichWithEcommerceData: false } }}",
                "options": {"timeout": 300000},
            },
            "id": "apify-scrape",
            "name": "Apify Facebook Ads Scrape",
            "type": "n8n-nodes-base.httpRequest",
            "typeVersion": 4.5,
            "position": [560, 0],
            "credentials": {"httpHeaderAuth": {"id": "", "name": "Apify API"}},
        },
        {
            "parameters": {
                "mode": "runOnceForAllItems",
                "language": "javaScript",
                "jsCode": clean,
            },
            "id": "clean-ads",
            "name": "Clean and enrich ads",
            "type": "n8n-nodes-base.code",
            "typeVersion": 2,
            "position": [840, 0],
        },
        {
            "parameters": {
                "mode": "runOnceForAllItems",
                "language": "javaScript",
                "jsCode": dedupe,
            },
            "id": "dedupe-creatives",
            "name": "Dedupe creatives",
            "type": "n8n-nodes-base.code",
            "typeVersion": 2,
            "position": [1120, 0],
        },
    ],
    "connections": {
        "Manual Trigger": {"main": [[{"node": "Workflow Config", "type": "main", "index": 0}]]},
        "Workflow Config": {
            "main": [[{"node": "Apify Facebook Ads Scrape", "type": "main", "index": 0}]]
        },
        "Apify Facebook Ads Scrape": {
            "main": [[{"node": "Clean and enrich ads", "type": "main", "index": 0}]]
        },
        "Clean and enrich ads": {
            "main": [[{"node": "Dedupe creatives", "type": "main", "index": 0}]]
        },
    },
    "settings": {"executionTimeout": 900},
    "meta": {"templateCredsSetupCompleted": False},
}

out = root / "workflow" / "mysivi_ad_analyzer.json"
out.write_text(json.dumps(workflow, indent=2), encoding="utf-8")
print("Wrote", out)