# Workflow execution log (local n8n)

Workflow: **MySivi Ad Library Analyzer** (`nfwK8bTKcPIW4bMe`)

| ID | Status | Gemini analysed | Notes |
|----|--------|-----------------|--------|
| 3 | success | 0 | Live Apify OK; pre-Gemini loop |
| 10 | success | 0 | Downloads OK; wrong Gemini model IDs |
| 11 | success | 0 (parse failed) | Single creative; multi-part JSON parse fixed after |
| 12 | success | 1 | 8× Gemini OK; score merge bug (only last loop item) |
| 13 | success | 1 | Score merge still broken |
| **14** | **success** | **8/8** | **Submission reference run** — files in this folder |
| **15** | success | **5/8** | 2× Gemini service unavailable; 1× parse_failed |
| report/ | — | **8/8** | HTML/JSON from exec **14** + Patterns patch (see README) |

Add new successful rows when you re-run for PDF / third verification run.