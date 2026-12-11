// Stage 5 — merge Gemini results with all creatives and compute final_score.
const config = $('Workflow Config1').first().json;
const weights = config.weights || { market: 0.5, creative: 0.5 };
const creativeWeights = config.creative_weights || {
  hook: 0.3,
  clarity: 0.2,
  offer: 0.15,
  cta: 0.15,
  local_fit: 0.2,
};

const staticData = $getWorkflowStaticData('global');
const analyses = Array.isArray(staticData.geminiParseResults)
  ? staticData.geminiParseResults
  : $('Parse Gemini JSON')
      .all()
      .map((i) => i.json);
staticData.geminiParseResults = [];

const creatives = $('Dedupe creatives')
  .all()
  .map((i) => ({ ...i.json }));
const analysisById = new Map();
for (const row of analyses) {
  const key = row.creative_id || row.dedupe_key;
  if (key) analysisById.set(String(key), row);
}

function creativeScoreFromAnalysis(analysis) {
  if (!analysis?.scores) return null;
  const s = analysis.scores;
  const sum =
    (creativeWeights.hook * Number(s.hook || 0) +
      creativeWeights.clarity * Number(s.clarity || 0) +
      creativeWeights.offer * Number(s.offer || 0) +
      creativeWeights.cta * Number(s.cta || 0) +
      creativeWeights.local_fit * Number(s.local_fit || 0)) /
    10;
  return Math.round(sum * 10000) / 10000;
}

const enriched = creatives.map((c) => {
  const key = String(c.creative_id || c.dedupe_key);
  const row = analysisById.get(key);
  const analysis = row?.gemini_analysis;
  const creativeScore = creativeScoreFromAnalysis(analysis);
  const analysed = creativeScore != null && row?.gemini_status === 'ok';
  const marketScore = Number(c.market_score) || 0;
  const finalScore =
    analysed && creativeScore != null
      ? Math.round(
          (weights.market * marketScore + weights.creative * creativeScore) * 10000,
        ) / 10000
      : null;

  return {
    ...c,
    gemini_status: row?.gemini_status || (c.selected_for_gemini ? 'not_run' : 'skipped'),
    gemini_analysis: analysis || null,
    creative_score: creativeScore,
    final_score: finalScore,
    analysed,
    hook_summary: analysis?.hook?.scroll_stop_reason || null,
    body_summary: analysis?.body?.summary || null,
    cta_on_screen: analysis?.cta?.on_screen || null,
    score_disagreement: false,
  };
});

const analysedRows = enriched.filter((r) => r.analysed);
const byMarket = [...analysedRows].sort((a, b) => b.market_score - a.market_score);
const byCreative = [...analysedRows].sort(
  (a, b) => (b.creative_score || 0) - (a.creative_score || 0),
);
const topMarket = byMarket[0];
const topCreative = byCreative[0];
if (topMarket && topCreative && topMarket.creative_id !== topCreative.creative_id) {
  for (const r of enriched) {
  const isTopM = r.creative_id === topMarket.creative_id;
  const isTopC = r.creative_id === topCreative.creative_id;
    if (isTopM && !isTopC) r.score_disagreement = true;
    if (isTopC && !isTopM) r.score_disagreement = true;
  }
}

const ranked = [...enriched].sort((a, b) => {
  const af = a.final_score;
  const bf = b.final_score;
  if (af != null && bf != null && bf !== af) return bf - af;
  if (af != null && bf == null) return -1;
  if (af == null && bf != null) return 1;
  if (b.market_score !== a.market_score) return b.market_score - a.market_score;
  return a.best_rank - b.best_rank;
});

return ranked.map((r, idx) => ({
  json: {
    ...r,
    final_rank: idx + 1,
    is_winner: idx === 0,
    is_runner_up: idx === 1,
    run_summary:
      idx === 0
        ? {
            creatives_total: enriched.length,
            creatives_analysed: analysedRows.length,
            winner_creative_id: ranked[0]?.creative_id,
            winner_final_score: ranked[0]?.final_score,
          }
        : undefined,
  },
}));