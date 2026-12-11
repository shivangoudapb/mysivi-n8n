// Stage 7 — build HTML report (run once after Score and rank).
const config = $('Workflow Config1').first().json;
const rows = $('Score and rank').all().map((i) => i.json);
const winner = rows.find((r) => r.is_winner) || rows[0];
const runner = rows.find((r) => r.is_runner_up) || rows[1];
const analysed = rows.filter((r) => r.analysed);
const summary = rows[0]?.run_summary || {};

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function hookBodyCta(r) {
  const a = r.gemini_analysis;
  if (!a) {
    return {
      hook: r.hook_summary || '—',
      body: r.body_summary || r.body || '—',
      cta: r.cta_on_screen || r.cta_button || '—',
    };
  }
  return {
    hook: [a.hook?.first_3s_visual, a.hook?.first_3s_spoken]
      .filter(Boolean)
      .join(' / ') || '—',
    body: a.body?.summary || '—',
    cta: a.cta?.on_screen || a.cta?.spoken || r.cta_button || '—',
  };
}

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
        `Explicit offer stated: ${offerYes.length} creatives (${offerYes.map((r) => `#${r.best_rank}`).join(', ')}) vs ${offerNo.length} without (${offerNo.map((r) => `#${r.best_rank}`).join(', ')}). Avg best_rank ${yo.toFixed(1)} with offer vs ${no.toFixed(1)} without.`,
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
      `Hook format: ${callLike} of ${analysed.length} analysed creatives open with a phone-call / eavesdrop-style hook (Gemini hook_type or first-3s audio).`,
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
      `Score tension: top market proxy is creative ${topMarket.creative_id} (market_score ${topMarket.market_score}, best_rank ${topMarket.best_rank}) vs top Gemini rubric ${topCreative.creative_id} (creative_score ${topCreative.creative_score}).`,
    );
  }

  const failed = allRows.filter((r) => r.selected_for_gemini && r.gemini_status !== 'ok');
  if (failed.length) {
    observations.push(
      `${failed.length} selected creatives were not fully scored (status: ${[...new Set(failed.map((r) => r.gemini_status))].join(', ')}).`,
    );
  }

  return observations.slice(0, 6);
}

const insightLines = buildInsights(analysed, rows);
const insightsHtml = insightLines.map((line) => `<li>${esc(line)}</li>`).join('\n');

function whyWinner(w, runnerUp) {
  if (!w || !runnerUp) {
    return 'Top hybrid final_score among Gemini-analysed video creatives in this run.';
  }
  const parts = [];
  if (w.final_score != null && runnerUp.final_score != null) {
    parts.push(
      `final_score ${w.final_score} vs runner-up ${runnerUp.final_score}`,
    );
  }
  if (w.market_score > runnerUp.market_score) {
    parts.push('stronger library rank / duplication / longevity proxy');
  } else if (w.creative_score > runnerUp.creative_score) {
    parts.push('stronger Gemini creative rubric');
  }
  if (w.score_disagreement || runnerUp.score_disagreement) {
    parts.push('note: market-leading and creative-leading ads differ — hybrid score picks the balance');
  }
  return parts.join('; ') || 'Top hybrid score in this sample.';
}

const tableRows = analysed
  .sort((a, b) => (a.final_rank || 999) - (b.final_rank || 999))
  .map((r) => {
    const hbc = hookBodyCta(r);
    return `<tr>
      <td>${esc(r.final_rank)}</td>
      <td>${esc(r.creative_id)}</td>
      <td>${esc((r.languages_guess || []).join(', '))}</td>
      <td>${esc(r.gemini_analysis?.ad_format || '—')}</td>
      <td>${esc(r.best_rank)}</td>
      <td>${esc(r.ad_count)}</td>
      <td>${esc(r.days_running)}</td>
      <td>${esc(r.creative_score)}</td>
      <td>${esc(r.final_score)}</td>
    </tr>`;
  })
  .join('\n');

const analysedDetail = analysed
  .sort((a, b) => (a.final_rank || 999) - (b.final_rank || 999))
  .map((r) => {
    const h = hookBodyCta(r);
    return `<h3>Creative ${esc(r.creative_id)} (final rank ${esc(r.final_rank)})</h3>
    <p><strong>Hook:</strong> ${esc(h.hook)}</p>
    <p><strong>Body:</strong> ${esc(h.body)}</p>
    <p><strong>CTA:</strong> ${esc(h.cta)}</p>`;
  })
  .join('\n');

const w = winner ? hookBodyCta(winner) : { hook: '—', body: '—', cta: '—' };
const ru = runner ? hookBodyCta(runner) : null;

const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>MySivi Ad Library Analysis</title>
  <style>
    body { font-family: system-ui, sans-serif; max-width: 960px; margin: 2rem auto; padding: 0 1rem; line-height: 1.45; color: #111; }
    h1 { font-size: 1.6rem; } h2 { margin-top: 2rem; font-size: 1.2rem; }
    table { border-collapse: collapse; width: 100%; font-size: 0.9rem; }
    th, td { border: 1px solid #ccc; padding: 0.4rem 0.5rem; text-align: left; }
    th { background: #f4f4f4; }
    .note { background: #fff8e6; padding: 0.75rem; border-radius: 6px; }
    .winner { background: #f0fdf4; padding: 1rem; border-radius: 8px; }
  </style>
</head>
<body>
  <h1>MySivi Meta Ad Library — Creative Analysis</h1>
  <p>Scrape: ${esc(config.ad_library_url)}<br/>
     Date: ${esc(config.scrape_date)} · Ads in sample: ${esc(summary.scrape_ad_count || rows[0]?.scrape_ad_count || '—')} · Unique creatives: ${esc(summary.creatives_total || rows.length)} · Gemini analysed: ${esc(summary.creatives_analysed || analysed.length)}</p>

  <div class="note">
    <strong>Method.</strong>
    <ol>
      <li>Scrape MySivi India Ad Library (active, sorted by total impressions proxy) via Apify.</li>
      <li>Clean to one row per ad×media; flag catalog templates.</li>
      <li>Dedupe video creatives by <code>xpv_asset_id</code> from the Facebook <code>efg</code> param; compute market score.</li>
      <li>Download and analyse up to ${esc(config.max_creatives_to_analyze)} top video creatives with Gemini (${esc(config.gemini_model || 'models/gemini-3.5-flash-lite')}).</li>
      <li>Blend 50/50 market + creative scores; export HTML + JSON.</li>
    </ol>
    Meta does not expose impression counts for these India library ads — sort rank is a proxy, not verified spend.
  </div>

  <h2>Winner</h2>
  <div class="winner">
    <p><strong>Creative ID:</strong> ${esc(winner?.creative_id)} · <strong>Final score:</strong> ${esc(winner?.final_score)} (market ${esc(winner?.market_score)}, creative ${esc(winner?.creative_score)})</p>
    <p><strong>Hook:</strong> ${esc(w.hook)}</p>
    <p><strong>Body:</strong> ${esc(w.body)}</p>
    <p><strong>CTA:</strong> ${esc(w.cta)}</p>
    <p><strong>Why it won:</strong> ${esc(whyWinner(winner, runner))}</p>
  </div>

  ${
    ru
      ? `<h2>Runner-up</h2>
  <p><strong>Creative ID:</strong> ${esc(runner.creative_id)} · Final ${esc(runner.final_score)}</p>
  <p>Hook: ${esc(ru.hook)} · Body: ${esc(ru.body)} · CTA: ${esc(ru.cta)}</p>`
      : ''
  }

  <h2>Ranking (analysed creatives)</h2>
  <table>
    <thead><tr>
      <th>Rank</th><th>Creative</th><th>Language guess</th><th>Format</th>
      <th>Best ad rank</th><th># Ads</th><th>Days running</th><th>Creative score</th><th>Final</th>
    </tr></thead>
    <tbody>${tableRows}</tbody>
  </table>

  <h2>Hook / body / CTA (analysed)</h2>
  ${analysedDetail}

  <h2>Patterns (this run)</h2>
  <ul>${insightsHtml}</ul>

  <h2>Limitations</h2>
  <ul>
    <li>Sample size limited to ${esc(config.results_limit)} ads from a larger active library.</li>
    <li>Video URLs expire; re-scrape required for re-analysis.</li>
    <li>Gemini may mis-transcribe audio; claims in ads are model-reported, not verified.</li>
    <li>Catalog/dynamic product ads excluded from dedupe where flagged.</li>
    <li>Image-only / non-video creatives are not Gemini-analysed (listed with <code>gemini_status: skipped</code>).</li>
    <li>Patterns above describe this sample only (N=${esc(config.results_limit)} ads), not the full ~630-ad library.</li>
  </ul>
</body>
</html>`;

const stripped = rows.map((r) => {
  const { video_url, gemini_raw_preview, ...rest } = r;
  return rest;
});

return [
  {
    json: {
      report_html: html,
      results_json: stripped,
      insights: insightLines,
      report_meta: {
        generated_at: new Date().toISOString(),
        winner_creative_id: winner?.creative_id,
        winner_final_score: winner?.final_score,
        execution_note: 'Regenerate by running the workflow; download HTML from Report HTML file.',
      },
    },
  },
];