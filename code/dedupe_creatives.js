// Stage 3 — run once for all items. Copy into n8n Code node "Dedupe creatives".
const staticData = $getWorkflowStaticData('global');
staticData.geminiParseResults = [];

const config = $('Workflow Config1').first().json;
const maxAnalyze = Number(config.max_creatives_to_analyze) || 8;
const marketWeights = config.market_weights || {
  best_rank: 0.5,
  ad_count: 0.25,
  longevity: 0.25,
};

const rows = $input.all().map((i) => i.json);

function parseEfgFromUrl(url) {
  if (!url) return null;
  try {
    const match = String(url).match(/[?&]efg=([^&]+)/i);
    if (!match) return null;
    let efg = decodeURIComponent(match[1].replace(/\+/g, ' '));
    const jsonStr = Buffer.from(efg, 'base64').toString('utf8');
    return JSON.parse(jsonStr);
  } catch {
    return null;
  }
}

function fallbackKey(row) {
  const duration =
    row._duration_s != null ? String(row._duration_s) : 'na';
  const title = (row.title || '').slice(0, 80);
  const body = (row.body || '').slice(0, 80);
  return `copy:${title}|${body}|${duration}`;
}

// Ads used for rank denominator (non-catalog, unique ranks)
const nonCatalogAdRanks = new Set();
for (const r of rows) {
  if (r.is_catalog_template) continue;
  nonCatalogAdRanks.add(r.rank);
}
const N = Math.max(nonCatalogAdRanks.size, 1);

const enriched = rows.map((r) => {
  const videoUrl = r.video_sd_url || r.video_hd_url || null;
  const efg = parseEfgFromUrl(videoUrl);
  const assetId =
    efg?.xpv_asset_id != null ? String(efg.xpv_asset_id) : null;
  const durationS = efg?.duration_s != null ? Number(efg.duration_s) : null;
  const dedupeKey = assetId
    ? `asset:${assetId}`
    : fallbackKey({ ...r, _duration_s: durationS });
  return { ...r, video_url: videoUrl, asset_id: assetId, duration_s: durationS, dedupe_key: dedupeKey, efg_parsed: !!efg };
});

const groups = new Map();
for (const r of enriched) {
  if (r.is_catalog_template) continue;
  const key = r.dedupe_key;
  if (!groups.has(key)) groups.set(key, []);
  groups.get(key).push(r);
}

function uniq(arr) {
  return [...new Set(arr.filter(Boolean))];
}

const creatives = [];
let efgParsedCount = 0;
let videoRows = 0;

for (const [dedupeKey, members] of groups.entries()) {
  const withVideo = members.filter((m) => m.media_type === 'video' && m.video_url);
  videoRows += withVideo.length;
  if (withVideo.some((m) => m.efg_parsed)) efgParsedCount += 1;

  const ranks = members.map((m) => m.rank);
  const bestRank = Math.min(...ranks);
  const avgRank = ranks.reduce((a, b) => a + b, 0) / ranks.length;
  const oldest = members.reduce((best, m) => {
    if (m.days_running == null) return best;
    if (!best || m.days_running > best.days_running) return m;
    return best;
  }, null);

  const rep =
    withVideo.sort((a, b) => a.rank - b.rank)[0] ||
    members.sort((a, b) => a.rank - b.rank)[0];

  creatives.push({
    creative_id: rep.asset_id || dedupeKey,
    dedupe_key: dedupeKey,
    asset_id: rep.asset_id,
    duration_s: rep.duration_s,
    ad_count: uniq(members.map((m) => m.ad_id)).length,
    asset_row_count: members.length,
    best_rank: bestRank,
    avg_rank: Math.round(avgRank * 100) / 100,
    days_running: oldest?.days_running ?? rep.days_running,
    oldest_start_date: oldest?.start_date ?? rep.start_date,
    pages: uniq(members.map((m) => m.page_name)),
    platforms: uniq(members.flatMap((m) => m.platforms || [])),
    languages_guess: uniq(members.flatMap((m) => m.language_guess || [])),
    stores: uniq(members.map((m) => m.store)),
    representative_ad_id: rep.ad_id,
    title: rep.title,
    body: rep.body,
    cta_button: rep.cta_button,
    video_url: rep.video_url,
    media_type: rep.media_type,
    has_video: !!(rep.media_type === 'video' && rep.video_url),
    efg_parsed: rep.efg_parsed,
    is_catalog_template: false,
  });
}

const adCountVals = creatives.map((c) => c.ad_count);
const longevityVals = creatives.map((c) => c.days_running || 0);
const minCount = Math.min(...adCountVals);
const maxCount = Math.max(...adCountVals);
const minDays = Math.min(...longevityVals);
const maxDays = Math.max(...longevityVals);

function scaleMinMax(val, min, max) {
  if (max <= min) return 1;
  return (val - min) / (max - min);
}

for (const c of creatives) {
  const bestRankScore =
    N <= 1 ? 1 : 1 - (c.best_rank - 1) / (N - 1);
  const adCountScore = scaleMinMax(c.ad_count, minCount, maxCount);
  const longevityScore = scaleMinMax(c.days_running || 0, minDays, maxDays);
  c.market_score =
    Math.round(
      (marketWeights.best_rank * bestRankScore +
        marketWeights.ad_count * adCountScore +
        marketWeights.longevity * longevityScore) *
        10000,
    ) / 10000;
  c.best_rank_score = Math.round(bestRankScore * 10000) / 10000;
  c.ad_count_score = Math.round(adCountScore * 10000) / 10000;
  c.longevity_score = Math.round(longevityScore * 10000) / 10000;
}

creatives.sort((a, b) => {
  if (b.market_score !== a.market_score) return b.market_score - a.market_score;
  return a.best_rank - b.best_rank;
});

let selected = 0;
const out = creatives.map((c, idx) => {
  const selectedForGemini =
    c.has_video && selected < maxAnalyze;
  if (selectedForGemini) selected += 1;
  return {
    json: {
      ...c,
      market_rank: idx + 1,
      selected_for_gemini: selectedForGemini,
      scrape_ad_count: N,
      dedupe_stats: idx === 0 ? {
        total_asset_rows: rows.length,
        unique_creatives: creatives.length,
        creatives_with_video: creatives.filter((x) => x.has_video).length,
        creatives_without_video: creatives.filter((x) => !x.has_video).length,
        efg_parse_rate_among_video_creatives: creatives.filter((x) => x.has_video).length
          ? Math.round((efgParsedCount / creatives.filter((x) => x.has_video).length) * 100) / 100
          : 0,
        using_asset_id_dedupe: creatives.filter((x) => x.asset_id).length,
        fallback_dedupe_keys: creatives.filter((x) => !x.asset_id).length,
      } : undefined,
    },
  };
});

return out;