# CURSOR BRIEF: MySivi Facebook Ad Library Analyzer (n8n workflow)

You are helping a candidate complete a take-home assignment for a recruitment process. This file is your full context. Read all of it before doing anything. Do not start building until you have completed the "First actions" in section 17.

---

## 0. Rules for you (Cursor)

1. **Build in stages, not all at once.** Each stage in section 7 must be built, tested on real data, and confirmed with the user before the next stage starts. Do not generate the whole workflow JSON in one go.
2. **Never invent data.** If a field is missing or a result is unclear, say so. Do not make up impression numbers, spend, or reach. They do not exist in this dataset (see section 4).
3. **Be honest about proxies.** The word "best" is defined by proxy signals (section 6). Label them as proxies everywhere, including in the report.
4. **No secrets in files.** API keys and tokens go into n8n credentials or a local `.env` that is git-ignored. The exported workflow JSON must contain no keys, tokens or signed URLs.
5. **Zero-cost constraint.** The assignment says it must not cost money to build or demo. Respect the budget limits in section 14. If you want to exceed any limit, ask first.
6. **Do not verify things from memory when they change often.** Check the current n8n node options, Apify actor input schema and Gemini API docs before relying on them. Model names and node parameters change.
7. **The output must not look like generic ChatGPT output.** The company said they have already received 5+ similar submissions and can recognise plain LLM output. Originality comes from the dedupe-by-video step, the product-reveal timing analysis, the hybrid scoring and the honest limitations. Keep these.
8. **The user must be able to explain every node in a Loom video.** Use clear node names, add sticky notes in the n8n canvas, and keep the Code nodes short and commented.
9. Ask at most one clarifying question at a time, and only when blocked. Otherwise state your assumption and proceed.

---

## 1. The assignment (verbatim)

> Build an n8n workflow for Facebook Ad Library Scraping and analyze running ads
>
> * Extract hook, body, CTA from each ad
> * Find out the best ad in the list
> * Ad library link: https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=IN&is_targeted_country=false&media_type=all&q=%22MySivi%22&search_type=keyword_exact_phrase&sort_data[direction]=desc&sort_data[mode]=total_impressions
>
> Please submit the results in a PDF, workflow json and a loom video explaining the entire workflow with a run.
>
> Notes:
> * You can use Apify to scrape ads and Google models to Analyse Videos
> * You don't have to scrape all ads
> * You should be able to do a few runs and a demo over google meet for free, it shouldn't cost any money to build this.
> * We know how a direct Chatgpt output looks like. Please use your brain, understand the problem statement and submit assignment. We have already received 5+ assignments that are very similar.

### Deliverables
1. A **PDF** with the results.
2. The **workflow JSON** (importable into n8n).
3. A **Loom video** explaining the whole workflow, including a live run (recorded by the user, not you).

---

## 2. Company and role context

MySivi is an Indian AI English-speaking tutor app (grammar, pronunciation and fluency practice). The role is a 6-month growth/marketing internship in Bengaluru (HSR), stipend 35K INR. The job description asks for: data analysis for founders, performance marketers and creative teams; automating manual analysis with n8n; AI agents for content generation; making paid marketing efficient; funnel optimisation; Meta and Google ads. They want someone analytical, strong at prompt engineering, passionate about growth and content, a "vibe coder".

So the assignment tests: n8n automation, prompt engineering, and marketing/ad-creative analysis. The submission should show marketing judgement, not only tooling.

---

## 3. What has been done so far

- The user looked at the Ad Library by hand. About 630 active ads match. The public page shows only: Library ID, start date, platforms, and "This ad has multiple versions". No ad text analysis is possible by hand at this scale.
- The user chose the Apify actor **`apify/facebook-ads-scraper`** (actor ID `JJghSZmShuco4j9gJ`).
- A test scrape was run with `resultsLimit: 50`. Dataset ID: `TJNtQTKK3BQDUSwdq` (an unnamed dataset, so it may expire; the user should save an export to `samples/`). The run took about 24 seconds. At the actor's listed price (about $3.40 per 1,000 ads) that is roughly $0.17. Confirm in Apify billing.
- Two videos were downloaded by hand and analysed in Google AI Studio with a Gemini Flash model to test the prompt. Results are in section 5.
- Gemini API key (free, from AI Studio) and Apify API token: the user has these but has **not yet added them as credentials in n8n**. They will add them when you tell them to (see "Credentials protocol" in section 13).

### Environment (already set up; do not redo)
- Laptop: Windows 11, x64 Intel i5-12500H, 16 GB RAM, **PowerShell** is the shell. Use Windows-friendly commands and paths. Avoid bash-only syntax unless it is inside the n8n container.
- **n8n is self-hosted Community Edition**, running in Docker Desktop via Docker Compose at **http://localhost:5678**. The compose file lives in a separate folder (`n8n-local`, project name `n8n-local`), not in this project folder. Do not modify it or recreate the container. Never run `docker compose down -v` (it deletes the data volume with workflows and credentials).
- The owner account is created. The instance-level MCP is enabled in n8n and connected to Cursor (the user may still need to confirm this in Stage 0).
- This project folder is `mysivi-n8n`, opened in Cursor.
- The user also uses Apify MCP in Cursor.

### Apify input that worked
```json
{
  "startUrls": [{ "url": "<the Ad Library URL above>" }],
  "resultsLimit": 50,
  "isDetailsPerAd": false,
  "includeAboutPage": false,
  "onlyTotal": false,
  "enrichWithEcommerceData": false
}
```
Leave the actor's own active-status and sorting inputs empty. The URL already carries `active_status=active` and `sort_data[mode]=total_impressions&sort_data[direction]=desc`. The dataset came back in that order. **Not yet verified:** that the dataset order matches the order shown on the live Ad Library page. Verify this in Stage 1 by comparing the first 5 Library IDs with the browser.

Keep `isDetailsPerAd` off. It adds spend and reach detail that is mostly populated for EU-targeted ads and is likely empty for India.

---

## 4. What the scraped data contains (findings from 50 ads)

### Fields that matter (JSON paths per dataset item)
| Purpose | Path |
|---|---|
| Ad ID | `adArchiveID` (also `adArchiveId`) |
| Page name | `pageName` (MySivi runs 6+ pages: "MySivi Spoken English App", "MySivi AI - Practice English", "MySivi AI", "MySivi", "MySivi - Best English Speaking App", "MySivi AI - Learn English") |
| Page likes | `snapshot.pageLikeCount` (values seen: 1640, 67, 49, 446, 65, 195193) |
| Start date | `startDate` (unix seconds), `startDateFormatted` (ISO string) |
| Active | `isActive` |
| Platforms | `publisherPlatform` (array: FACEBOOK, INSTAGRAM, AUDIENCE_NETWORK, MESSENGER, THREADS, WHATSAPP) |
| Format | `snapshot.displayFormat`, which was `DCO` for all 50 ads |
| Headline | `snapshot.title` |
| Body text | `snapshot.body.text` |
| CTA button | `snapshot.ctaText` (all were "Install now"), `snapshot.ctaType` (`INSTALL_MOBILE_APP`) |
| Link | `snapshot.linkUrl` (Google Play `com.practice.ninja_study` or Apple `itunes.apple.com/app/id1644736135`) |
| Media | `snapshot.cards[]` with `videoHdUrl`, `videoSdUrl`, `videoPreviewImageUrl`, `title`, `body`, `ctaText`, `linkUrl` |
| Other media paths | `snapshot.videos[]`, `snapshot.images[]` (empty for the DCO ads seen; handle them for non-DCO ads) |

### Fields that are useless or empty
- `impressionsWithIndex.impressionsIndex` is always `-1`, `impressionsText` is null.
- `reachEstimate`, `spend`, `currency`, `totalActiveTime` are null.
- `collationCount` was always 1. Ignore it. The "multiple versions" shown in the Ad Library UI live in `snapshot.cards[]`, not here.
- `endDate` / `endDateFormatted` equals the scrape date for active ads. **Never use it.** Days running = scrape date minus `startDate`.
- **There is no real impressions number in this dataset.** The only impressions signal is the sort order (position in the list).

### Catalog / template ads
7 of 50 ads have `snapshot.title = "{{product.name}}"` and `snapshot.body.text = "{{product.brand}}"`. These are dynamic catalog (app) ads with unrendered placeholders and no real copy. Exclude them from copy analysis and flag them as "catalog/dynamic product ads" in the report.

### Video URLs
- `videoHdUrl` / `videoSdUrl` are signed `video.xx.fbcdn.net/...mp4` URLs. **They expire within days.** The download must happen in the same workflow run as the analysis. Never store these links for later.
- Use `videoSdUrl` for analysis (smaller, enough for Gemini). Fall back to HD if SD is null.
- The `efg` query parameter in these URLs is base64-encoded JSON (URL-decode it, then base64-decode). In the samples checked it contained `xpv_asset_id`, `duration_s` and `asset_age_days`, for example `xpv_asset_id: 2170465426875425, duration_s: 31`.
- **Hypothesis to verify in Stage 3:** `xpv_asset_id` identifies the underlying video asset, so it can be used to dedupe ads that reuse the same video. In the first ad, the two cards had identical copy but different asset IDs (2170465426875425 and 1413153954136522), so the same copy can sit on different videos. If the hypothesis fails, fall back to deduping by `(title + body + duration_s)` and tell the user.

### Duplication in the sample (grouped by ad text, before checking videos)
The top 50 collapsed into about 7 copy families. Rank = position in the impressions-sorted list (1 = highest). Computed by hand, so the workflow must recompute these.

| Copy family | Ads in top 50 | Best rank | Avg rank | Oldest start (days running at 2026-12-10) |
|---|---|---|---|---|
| Hinglish "MySivi Se Shuru Karo – Sirf ₹1 Mein" | 20 | 1 | ~19 | 9 Sep (92) |
| Bengali written in English letters ("₹1 theke English start korun") | 5 | 13 | ~21 | 25 Aug (107) |
| Kannada ("ಕೇವಲ ₹1ಕ್ಕೆ ಇಂಗ್ಲಿಷ್ ಕಲಿಯಿರಿ" / "English ಕಲಿಯುವುದು ಈಗ ಸುಲಭ") | 6 | 7 | ~25 | 3 Oct (68) |
| Telugu | 5 | 12 | ~30 | 18 Sep (83) |
| Marathi | 2 | 25 | 30 | 7 Nov (33) |
| Tamil (mentions "40 lakh+ learners" and speaking with real people) | 5 | 23 | ~38 | 22 Aug (110) |
| Catalog templates | 7 | 17 | ~32 | 24 Mar (261) |

Observations: ranks 1 to 6 are all Hinglish; Bengali has only 5 ads but an average rank close to Hinglish and has run for 107 days (a possible dark horse); the same copy appears with both Google Play and Apple links (iOS and Android variants).

### Caveats
- This is only the top 50 of about 630 ads.
- The ad text and the video are separate things. Many ads share text but may have different videos, which is why dedupe must be by video asset.

---

## 5. Results of the manual Gemini tests (prompt validation)

Both tests used a Gemini Flash model in Google AI Studio with a video upload and the 5-point prompt (hook, body, CTA, language/tone/viewer, strength/weakness). Gemini followed the structure, caught spoken Hinglish/Kannada, and read on-screen text.

### Test 1: Hinglish ad (rank 1 family)
- Format: a **fake voice-call UI** ("Neha / On a call...") with two illustrated avatars on a warm brown background.
- Hook (first seconds): Neha says "Thoda dheere bolo na", the man asks "Kyun? Kya hua?", then she says her parents think she is having an affair (because of daily English calls). A relatable family-misunderstanding skit.
- Body: MySivi as a judgement-free AI English practice partner; claim (as reported by Gemini, **unverified**) that "1 crore people practice daily"; offer card "LIMITED TIME OFFER ₹1, Autopay, cancel anytime", plus 24/7 AI teacher, 500+ exercises.
- CTA: spoken "Aap bhi aaj hi shuru kijiye. Trial sirf ₹1 mein."; on-screen Google Play "Install" and the ₹1 offer card.
- Weakness noted: the product name and app function appear late (roughly 15 to 20 seconds in).

### Test 2: Kannada ad
- Same fake-call format ("Priya / On a call..."). Two speakers discover they are both from Tumakuru and agree to practise English daily at 10 PM.
- About 18 seconds long. **No price or offer stated.** CTA is only a blue "Install Now" button with the MySivi logo. The spoken CTA was muffled and Gemini transcribed it ambiguously ("download MySivi" vs "download my CV").
- Product name and purpose appear only in the last ~3 seconds.

### Lessons for the workflow
1. The ad text fields tell you almost nothing about the real hook. The hook lives in the video. This is the justification for using Gemini on the videos.
2. The signature creative style seems to be the fake phone call, but story and offer vary by language.
3. Gemini's transcription of muffled audio is unreliable. The prompt must ask for a confidence level and prefer on-screen text for the CTA.
4. Two original analysis fields emerged: **product-reveal second** (when the brand or app function first appears) and **explicit offer present (yes/no)**. Keep them.
5. The "hook = first 3 seconds" definition applies to the hook only. Gemini analyses the whole video for the other fields.
6. Gemini's factual claims (for example "1 crore users") may be hallucinated. Add a field for claims made in the ad and flag them as "reported by model, not verified".

---

## 6. Key design decisions (already agreed with the user)

### Definition of "best ad"
The brief does not define it, and real impressions are unavailable, so "best" is a **hybrid score** that is transparent and adjustable:

1. **Market signal (proxy for performance), default weight 50%**
   - Best rank of any ad using this creative, in the impressions-sorted list (higher is better).
   - Ad count: how many ads in the sample use this creative (advertisers duplicate and scale what works).
   - Longevity: days running of the oldest ad using it.
2. **Creative quality (Gemini rubric), default weight 50%**
   - Scores 1 to 10 for: hook strength, message clarity, offer strength, CTA clarity, local-language fit.

State this limitation openly in the report and in the Loom: Meta does not expose impressions for these ads in India, so rank, duplication and longevity are used as proxies for performance, combined with an AI-scored creative rubric.

The weights are the user's decision and should be easy to change (single config node). Do not hardcode them deep inside code.

### Unit of analysis
A **creative** = a unique video asset (see the dedupe hypothesis in section 4). One ad can contain multiple assets (multiple cards). One asset can appear in many ads.

### Output shape
- A ranked table of creatives with market score, creative score and final score.
- The winner with hook / body / CTA and a plain-language explanation of why it beat the runner-up.
- A short "patterns" section comparing the top creatives, for example whether top-ranked creatives reveal the product earlier, whether they state an offer, and whether the fake-call format dominates.
- A limitations section.

---

## 7. Workflow spec (build in this order, confirm after each stage)

Name nodes clearly. Add sticky notes. Test each stage with the saved sample data (pin data in n8n) before connecting live APIs.

### Stage 0: Setup
- Repo/folder layout (section 12), `.gitignore`, `.env.example`.
- Confirm the n8n MCP connection works: list the user's workflows through the n8n MCP. If it fails, tell the user what to check (Instance settings > Instance-level MCP enabled, client connected, workflow marked "Available in MCP" or auto-expose on). Do not create credentials yet.
- Do not ask for keys in chat, ever. Credentials are handled later by the "Credentials protocol" in section 13.
- Look at the current n8n docs for: Apify node operations, Google Gemini node (does it support video analysis with binary input?), HTTP Request node binary download.

### Stage 1: Config + Scrape
- **Manual Trigger** then **Config node** (Set node or Code node) holding: `ad_library_url`, `results_limit` (default 30), `max_creatives_to_analyze` (default 8), weights (section 10), `scrape_date`.
- **Apify scrape**: either the official n8n Apify node (Run actor, then Get dataset items) or an HTTP Request to Apify's run-sync-get-dataset-items endpoint for `apify~facebook-ads-scraper`. Pick whichever works reliably on n8n Cloud, and explain why. Use the input shown in section 3. Pass a cost cap if the API supports it for this actor.
- Verify: item count equals `results_limit`; first 5 Library IDs match the live Ad Library page order (ask the user to check in the browser).

### Stage 2: Clean and enrich (Code node)
For each item, in list order:
- `rank` = position (1-based). `days_running` = scrape date minus `startDate`.
- Flag and exclude catalog ads (`snapshot.title` contains `{{product`).
- Extract all media from `snapshot.cards[]` (fallback `snapshot.videos[]`, `snapshot.images[]`): video SD/HD URL, preview image URL, card title, card body, CTA text, link.
- Extract `platform_count` and platform list, `pageName`, `pageLikeCount`, store (Play vs Apple, from `linkUrl`).
- Detect language from the script of the text (Devanagari, Kannada, Telugu, Tamil, Bengali; Latin script with Bengali or Hindi words needs a simple heuristic or can be left to Gemini).
- Output one record per (ad, media asset).

### Stage 3: Dedupe into creatives (Code node)
- Compute `asset_id` from the `efg` parameter of the video URL (URL-decode, base64-decode, parse JSON, read `xpv_asset_id` and `duration_s`). **Verify the hypothesis** on the real data and report the result to the user: how many ads, how many unique assets, any ads with no video.
- Group by `asset_id`. For each creative compute: `ad_count`, `best_rank`, `avg_rank`, `oldest_start`, `days_running` (of oldest), `pages`, `platforms`, `languages`, `representative_ad_id`, a fresh `video_url` (SD preferred), the copy text.
- Compute a preliminary **market score** (section 10) and sort.
- Select the top `max_creatives_to_analyze` creatives for Gemini. Creatives with no video go to a text/image-only analysis path (or are listed as "not analysed" with a reason).

### Stage 4: Gemini video analysis (loop)
- For each selected creative, sequentially (Split In Batches / loop):
  1. **Download** the video (HTTP Request, response as file/binary). Handle failure (expired link, 4xx) with a clear error record and continue (`continueOnFail`). If expired, record `status: "download_failed"`; never silently drop it.
  2. **Send to Gemini** with the prompt in section 9. Use the n8n Google Gemini node if it supports video, otherwise an HTTP Request to the Gemini API with inline base64 data (fine for small SD videos under the request size limit) or the File API for larger ones. Check current docs.
  3. Ask for **JSON output** (structured output / `responseMimeType: application/json` with a schema if available). Temperature low (0.2 or similar).
  4. Parse and validate the JSON. If invalid, retry once, then record `status: "parse_failed"` with the raw text.
  5. Add a **Wait** of a few seconds between calls to stay inside free-tier rate limits.
- Choose a current Gemini Flash model that supports video input on the free tier. Check the docs; do not rely on a remembered model name. Put the model name in the Config node.

### Stage 5: Scoring and ranking (Code node)
- Combine market score and creative score (section 10) into the final score, sort, mark winner and runner-up.
- Include a "score disagreement" flag when a creative is top by market score but low by creative score, or the reverse. That makes a good talking point.

### Stage 6: Insights (optional but valuable; it is the originality layer)
- Across analysed creatives: correlation-style observations (not statistics theatre): product-reveal second versus rank, offer present versus rank, language versus rank, fake-call format share. Use a second, small Gemini text call (or Code) to write 4 to 6 sharp, specific observations from the structured results. The observations must cite the data (ranks, seconds), not generic marketing advice.

### Stage 7: Report
- Produce a clean HTML (or Markdown) report from the results: summary, ranking table, winner card (hook / body / CTA / why best), runner-up comparison, patterns, limitations, method.
- The user will print/export it to PDF for submission. If a reliable free PDF path exists inside n8n, you may propose it, but HTML or Markdown output is acceptable.
- Also output the full structured results as JSON for transparency.

### Stage 8: Hardening and export
- Error handling, retries, clear statuses. Test a full run end to end three times.
- Export the workflow JSON. **Check the export contains no credentials, tokens or signed URLs** (n8n normally exports credential references only; check anyway).
- Write `README.md` with setup steps and a Loom talking-points outline (section 16).

---

## 8. Data shapes between stages

### Stage 2 output (per ad-asset record)
```json
{
  "ad_id": "2274863216692701",
  "rank": 1,
  "page_name": "MySivi Spoken English App",
  "page_likes": 1640,
  "start_date": "2026-10-16",
  "days_running": 55,
  "platforms": ["FACEBOOK","INSTAGRAM","AUDIENCE_NETWORK","MESSENGER"],
  "store": "play",
  "display_format": "DCO",
  "title": "...",
  "body": "...",
  "cta_button": "Install now",
  "media_type": "video",
  "video_sd_url": "...",
  "video_hd_url": "...",
  "preview_image_url": "...",
  "is_catalog_template": false
}
```

### Stage 3 output (per creative)
```json
{
  "creative_id": "<xpv_asset_id>",
  "duration_s": 31,
  "ad_count": 4,
  "best_rank": 1,
  "avg_rank": 3.5,
  "days_running": 55,
  "pages": ["..."],
  "languages_guess": ["hinglish"],
  "title": "...",
  "body": "...",
  "video_url": "...",
  "market_score": 0.0
}
```

### Gemini output schema (Stage 4)
```json
{
  "hook": {
    "first_3s_visual": "",
    "first_3s_spoken": "",
    "hook_type": "e.g. fake phone call / skit / question / testimonial / offer-first / demo",
    "scroll_stop_reason": ""
  },
  "body": {
    "summary": "2 sentences max",
    "offer_present": true,
    "offer_text": "",
    "claims_made": ["claims stated in the ad, not verified"]
  },
  "cta": {
    "spoken": "",
    "on_screen": "",
    "confidence": "low|medium|high"
  },
  "language": "",
  "tone": "",
  "target_viewer": "",
  "product_reveal_second": 0,
  "ad_format": "e.g. fake_phone_call, talking_head, ugc, animation, screen_recording",
  "scores": {
    "hook": { "score": 0, "why": "" },
    "clarity": { "score": 0, "why": "" },
    "offer": { "score": 0, "why": "" },
    "cta": { "score": 0, "why": "" },
    "local_fit": { "score": 0, "why": "" }
  },
  "strength": "",
  "weakness": "",
  "transcript_confidence": "low|medium|high"
}
```

---

## 9. Gemini prompt

The 5-point prompt below was already tested manually and worked. For the workflow, use the structured version (the schema in section 8 goes into the API's structured-output config; the text below goes in the prompt).

### Tested manual prompt (v1, for reference)
```
You are analysing a paid social video ad for MySivi, an AI English-speaking tutor app in India.

Return:
1. HOOK: what happens in the first 3 seconds (visual + spoken words), and why it would or wouldn't stop a scroll.
2. BODY: the main message and the offer, in 2 sentences.
3. CTA: any spoken or on-screen call to action, with exact wording.
4. Language, tone and target viewer.
5. One strength and one weakness.
```

### Workflow prompt (v2, structured; refine after testing)
```
You are a performance-marketing creative analyst reviewing one paid social video ad
for MySivi, an AI English-speaking practice app in India (Meta ads, Hindi and regional-language audiences).

Watch the full video, listen to the audio and read all on-screen text. Return ONLY valid JSON matching the provided schema.

Rules:
- HOOK means the first 3 seconds only (what is seen and heard). Everything else describes the full video.
- Do not invent anything. If something is unclear or inaudible, write "unclear" and lower the confidence field.
- For the CTA, prefer exact on-screen text. If the spoken CTA is muffled, say so and set cta.confidence to "low".
- product_reveal_second: the approximate second at which the brand name or what the app does is first clearly shown or said (integer, or null if never).
- offer_present is true only if a price, trial or discount is explicitly stated.
- claims_made: list factual claims the ad makes (e.g. user counts) exactly as stated. These are not verified.
- Scores are integers 1 to 10 and must be justified in one short sentence each, citing something concrete from the video:
  hook = would a viewer stop scrolling within 3 seconds;
  clarity = is it clear what the product is and does;
  offer = how compelling and clear is the offer or reason to act now;
  cta = how clear and easy is the next step;
  local_fit = how natural the language, setting and references are for the target audience.
- Be critical. Average ads should score 4 to 6. Reserve 9 to 10 for exceptional execution.
```

Calibration note: score 3 to 4 creatives and compare. If every ad gets 8+, the rubric is too generous. Tighten it.

---

## 10. Scoring (defaults, all configurable)

Config defaults:
```json
{
  "weights": { "market": 0.5, "creative": 0.5 },
  "market_weights": { "best_rank": 0.5, "ad_count": 0.25, "longevity": 0.25 },
  "creative_weights": { "hook": 0.30, "clarity": 0.20, "offer": 0.15, "cta": 0.15, "local_fit": 0.20 }
}
```

- `best_rank_score = 1 - (best_rank - 1) / (N - 1)` where N is the number of ads scraped (after cleaning).
- `ad_count_score` and `longevity_score`: min-max normalised across all creatives (not only the analysed ones).
- `market_score = weighted sum of the three`, range 0 to 1.
- `creative_score = weighted sum of Gemini scores / 10`, range 0 to 1.
- `final_score = w_market * market_score + w_creative * creative_score`.
- Tie-break: higher best rank, then more days running.

These weights are a judgement call the user has to defend. Do not change them silently. If the data suggests a problem (for example everything correlated, or one metric dominating), tell the user and propose a change.

---

## 11. Report content (what the PDF should contain)

1. **Summary:** what was scraped (URL, date, N ads), how many unique creatives, how many analysed, the winner in one paragraph.
2. **Method:** a simple diagram or numbered list of the workflow; why dedupe by video; how "best" is defined; the proxy limitation.
3. **Ranking table:** creative, language, format, best rank, ad count, days running, creative score, final score.
4. **Winner card:** hook, body, CTA (the three assignment fields), and why it won versus the runner-up.
5. **Hook / body / CTA table for every analysed creative** (this is the "extract from each ad" requirement).
6. **Patterns:** the specific, data-backed observations from Stage 6.
7. **Limitations and next steps:** no real impressions; sample of N from about 630; Gemini transcription errors; claims unverified; what would be done with more data (for example connecting MySivi's own Meta Ads Manager data).

---

## 12. Suggested repo layout

```
mysivi-n8n/
  CURSOR_BRIEF.md            <- this file
  README.md                  <- setup + Loom outline (write in Stage 8)
  .gitignore                 <- must include .env, samples/videos/
  .env.example               <- variable names only, no values
  samples/
    apify_dataset_top50.json <- exported from Apify (user saves this)
    gemini_test_hinglish.md  <- manual test output (user saves)
    gemini_test_kannada.md   <- manual test output (user saves)
    videos/                  <- downloaded test videos, git-ignored
  prompts/
    gemini_analysis_v2.md
  code/
    clean_ads.js             <- Stage 2 Code node source
    dedupe_creatives.js      <- Stage 3
    score_and_rank.js        <- Stage 5
  workflow/
    mysivi_ad_analyzer.json  <- exported n8n workflow (no secrets)
  report/
    sample_report.html
```

Keep Code-node JavaScript in `code/` as well, so it can be read and reviewed outside n8n.

---

## 13. Tools and MCP servers

### Apify MCP (recommended; the user can connect it)
Use it to inspect the actor's input schema, re-run small tests and read dataset items instead of guessing field names. Rules:
- Actor: `apify/facebook-ads-scraper`.
- Always set a small `resultsLimit` (30 or less) and a cost cap (`maxTotalChargeUsd` of about 0.5 or lower in the call options) on every run.
- Reuse existing data where possible: dataset `TJNtQTKK3BQDUSwdq` (may have expired; prefer `samples/apify_dataset_top50.json`).
- Do not run the actor repeatedly just to look at the data. Fetch fields selectively (the dataset items are large because of the signed media URLs).
- Never write the Apify token into files.

### n8n access (optional)
- **Fallback (always works):** Cursor writes workflow JSON and node code, and the user imports the JSON into n8n manually.
- **n8n's built-in instance-level MCP (preferred if available).** Per the n8n docs (checked Dec 2026), it can search, run, test, **and create/edit workflows** (building and editing is available from n8n 2.13.0). It exists on both n8n Cloud and self-hosted. Enable it under Instance settings > Instance-level MCP, then use the "Connect a client" dialog and pick Cursor (OAuth or API key). Each workflow must also be marked "Available in MCP" before a client can read or modify it. `execute_workflow` runs the published version by default, with a `manual` mode for unpublished ones. Check the current MCP tools reference in the n8n docs before relying on a specific tool.
- n8n publishes "n8n Skills" for coding agents (repo `n8n-io/skills`) that teach the agent n8n conventions. Install them if Cursor supports them, since they reduce broken workflows.
- The community **n8n-mcp** server (npx-based, by czlonkowski) is a third option that provides node documentation and uses `N8N_API_URL` / `N8N_API_KEY`. It is not needed if the built-in MCP works.
- The user runs **self-hosted Community Edition on localhost** (see section 3). The MCP URL is on localhost, which works because Cursor runs on the same machine.

### Credentials protocol (important)
- Credentials (Apify token, Gemini API key) are created by the **user in the n8n UI** (Credentials, then Create credential). Never ask them to paste keys into chat or put them in files.
- When a stage first needs a credential, stop and tell the user, in order: (1) which credential type to create (for example "Apify API" or the Google Gemini / Google AI credential type, whichever the chosen node uses), (2) the exact name to give it (for example `Apify account`, `Gemini API key`), (3) where to get the key (Apify: Settings > API & integrations; Gemini: AI Studio "Get API key"), (4) to test the credential with the Test button, then tell you it is done.
- If you use an HTTP Request node for an API, prefer an n8n credential (Header Auth or the predefined credential type) over typing a key into the node.
- After the user confirms, reference the credential by name in the workflow. Then continue.

### Compatibility with reviewers' n8n
The reviewers will probably import the JSON into **n8n Cloud**, not a self-hosted instance. So use only built-in nodes that exist on Cloud. No community nodes, no Execute Command node, no reading or writing local files on the laptop, no localhost URLs, no references to the Docker setup. Use credential names that are easy to re-link after import, and list the credentials needed in the README.

### Gemini
- Called from n8n with the user's free API key stored as an n8n credential. Check current model names and free-tier limits in the docs before choosing.

---

## 14. Constraints, budget and safety

- **Total spend must be zero out of pocket.** Apify free monthly credit, self-hosted n8n Community Edition (free, no time limit), Gemini free tier.
- Apify: scrape at most 30 ads per run by default (about 10 cents or less). Never leave `resultsLimit` empty (it would scrape everything). Plan for the user doing "a few runs" plus a live demo, so keep each run cheap and fast.
- Gemini: analyse at most 8 creatives per run by default; add waits for rate limits; check current free-tier limits.
- n8n runs locally and only while Docker Desktop is running on the laptop. The exported JSON is portable and is what gets submitted.
- Signed Facebook CDN URLs expire. Download inside the run.
- Scraping the public Ad Library through Apify is what the assignment suggests. Do not scrape anything else, and do not collect personal data.
- No secrets in git, in the JSON, in the report, or in chat.

---

## 15. Risks and things to verify (tell the user what you find)

1. Dataset order equals Ad Library order? (Stage 1)
2. `xpv_asset_id` in the `efg` parameter really identifies unique videos? (Stage 3)
3. Do all ads have video? Some may be image-only or text-only. Define the fallback path.
4. Can n8n Cloud download the Facebook CDN video links without extra headers? Test early.
5. Does the n8n Gemini node support video binary input in the user's n8n version? If not, use HTTP Request.
6. Do video sizes fit inline-base64 limits? If not, use the File API.
7. Gemini rate limits or errors on the free tier (add waits and retries).
8. Gemini may mis-transcribe muffled audio or invent claims. Keep confidence fields and the "unverified claims" label.
9. Is the 50/50 hybrid score producing a sensible winner? Sanity-check against the Hinglish (most ads, rank 1) and Bengali (dark horse) families.
10. Apify run time inside n8n (sync endpoint limits). Use async run + polling if needed.

---

## 16. Deliverables checklist and Loom outline

Checklist:
- [ ] Workflow JSON imports cleanly into a fresh n8n instance with only built-in nodes (the reviewers will likely use n8n Cloud), no secrets inside, and the README lists the credentials to re-link.
- [ ] Three successful full runs.
- [ ] Report exported to PDF.
- [ ] README with setup steps.
- [ ] Loom (user records): 5 to 8 minutes.

Suggested Loom outline (help the user write talking points, not a script to read):
1. The problem and what the brief leaves open ("best" is undefined; no impressions are exposed).
2. What I found in the data (only rank, dates, copy and video exist; 50 ads are really N creatives).
3. Workflow walk-through: scrape, clean, dedupe by video, Gemini analysis, scoring, report.
4. Why the scoring is hybrid and why the weights are what they are.
5. Live run.
6. The result: winner, runner-up, what patterns emerged.
7. Limitations and what I would do next with MySivi's real ad-account data.

---

## 17. First actions (do these now, in order)

1. Read this whole file. In 8 to 10 lines, summarise back what you understand the task to be and what the winning approach is.
2. List any assumptions or questions (at most 5, most important first).
3. Check current docs for: n8n Apify node, n8n Google Gemini node (video support), the Gemini model to use on the free tier, and the Apify actor input schema. Report what you found in a short list.
4. Do **Stage 0 only** (folder structure, `.gitignore`, `.env.example`, empty prompt/code files).
5. Stop and wait for the user to confirm before starting Stage 1.
