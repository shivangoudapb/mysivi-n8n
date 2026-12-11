// Stage 6 — data-backed pattern notes from analysed creatives (no LLM required).
// Used by build_report.js; keep observations cite ranks / seconds / counts from this run only.

function avg(nums) {
  const v = nums.filter((n) => typeof n === 'number' && !Number.isNaN(n));
  if (!v.length) return null;
  return v.reduce((a, b) => a + b, 0) / v.length;
}

function buildInsights(analysed, allRows) {
  const observations = [];

  if (!analysed || analysed.length < 2) {
    observations.push(
      'Fewer than two creatives were fully analysed — cross-creative pattern notes are limited for this run.',
    );
    return observations;
  }

  const reveal = analysed
    .map((r) => ({
      rank: r.best_rank,
      sec: r.gemini_analysis?.product_reveal_second,
      id: r.creative_id,
    }))
    .filter((x) => x.sec != null && typeof x.sec === 'number');

  if (reveal.length >= 3) {
    const early = reveal.filter((x) => x.sec <= 12);
    const late = reveal.filter((x) => x.sec >= 20);
    if (early.length && late.length) {
      const e = avg(early.map((x) => x.rank));
      const l = avg(late.map((x) => x.rank));
      if (e != null && l != null) {
        observations.push(
          `Product reveal timing: ${early.length} creatives show the app/brand by ≤12s (avg library best_rank ${e.toFixed(1)}) vs ${late.length} at ≥20s (avg best_rank ${l.toFixed(1)}). In this scrape, ${e < l ? 'earlier' : 'later'} reveal aligns with the impression-sort rank proxy.`,
        );
      }
    }
  }

  const offerYes = analysed.filter((r) => r.gemini_analysis?.body?.offer_present === true);
  const offerNo = analysed.filter((r) => r.gemini_analysis?.body?.offer_present === false);
  if (offerYes.length && offerNo.length) {
    const yo = avg(offerYes.map((r) => r.best_rank));
    const no = avg(offerNo.map((r) => r.best_rank));
    if (yo != null && no != null) {
      observations.push(
        `Explicit offer stated: ${offerYes.length} creatives (${offerYes.map((r) => `#${r.best_rank}`).join(', ')}) vs ${offerNo.length} without a stated price/trial (${offerNo.map((r) => `#${r.best_rank}`).join(', ')}). Avg best_rank ${yo.toFixed(1)} with offer vs ${no.toFixed(1)} without — offers are common in this set but not a guarantee of top rank.`,
      );
    }
  }

  const langBuckets = new Map();
  for (const r of analysed) {
    const label =
      r.gemini_analysis?.language ||
      (Array.isArray(r.languages_guess) ? r.languages_guess.join('+') : '') ||
      'unknown';
    const key = String(label).slice(0, 40);
    if (!langBuckets.has(key)) langBuckets.set(key, []);
    langBuckets.get(key).push(r.best_rank);
  }
  if (langBuckets.size >= 2) {
    const parts = [...langBuckets.entries()]
      .map(([lang, ranks]) => `${lang}: n=${ranks.length}, avg best_rank ${avg(ranks)?.toFixed(1)}`)
      .slice(0, 4);
    observations.push(`Language mix among analysed videos: ${parts.join('; ')}.`);
  }

  let callLike = 0;
  for (const r of analysed) {
    const ht = String(r.gemini_analysis?.hook?.hook_type || '').toLowerCase();
    const spoken = String(r.gemini_analysis?.hook?.first_3s_spoken || '').toLowerCase();
    if (
      ht.includes('call') ||
      ht.includes('phone') ||
      spoken.includes('hello') ||
      ht.includes('eavesdrop')
    ) {
      callLike += 1;
    }
  }
  if (callLike > 0) {
    observations.push(
      `Hook format: ${callLike} of ${analysed.length} analysed creatives use a phone-call / eavesdrop-style opening (per Gemini hook_type or first-3s audio). This matches a large share of MySivi’s top-library video ads in the sample.`,
    );
  }

  const topMarket = [...analysed].sort((a, b) => b.market_score - a.market_score)[0];
  const topCreative = [...analysed].sort(
    (a, b) => (b.creative_score || 0) - (a.creative_score || 0),
  )[0];
  if (
    topMarket &&
    topCreative &&
    String(topMarket.creative_id) !== String(topCreative.creative_id)
  ) {
    observations.push(
      `Score tension: highest market proxy is creative ${topMarket.creative_id} (market_score ${topMarket.market_score}, best_rank ${topMarket.best_rank}) but highest Gemini rubric is ${topCreative.creative_id} (creative_score ${topCreative.creative_score}). Hybrid scoring is why the final winner may differ from “most duplicated in library.”`,
    );
  }

  const skippedVideo = allRows.filter((r) => r.selected_for_gemini && r.gemini_status !== 'ok');
  if (skippedVideo.length) {
    observations.push(
      `${skippedVideo.length} creatives were selected but not scored (status: ${[...new Set(skippedVideo.map((r) => r.gemini_status))].join(', ')}).`,
    );
  }

  return observations.slice(0, 6);
}

// n8n Code node: paste buildInsights + call from Build HTML report, or require inline.
if (typeof module !== 'undefined') {
  module.exports = { buildInsights };
}