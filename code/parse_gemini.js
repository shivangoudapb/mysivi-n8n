// Stage 4 — parse Gemini video analyze response (one item per creative).
const creative = $('Loop creatives').item.json;
const geminiOut = $input.first().json;

function extractText(out) {
  if (!out) return '';
  if (typeof out.content === 'string') return out.content;
  if (Array.isArray(out.content?.parts)) {
    const joined = out.content.parts
      .map((p) => (p && typeof p.text === 'string' ? p.text : ''))
      .join('');
    if (joined) return joined;
  }
  if (out.text) return out.text;
  if (Array.isArray(out.candidates?.[0]?.content?.parts)) {
    const joined = out.candidates[0].content.parts
      .map((p) => (p && typeof p.text === 'string' ? p.text : ''))
      .join('');
    if (joined) return joined;
  }
  return '';
}

if (geminiOut.error) {
  return [
    {
      json: {
        ...creative,
        gemini_status: 'api_error',
        gemini_error: String(geminiOut.error),
        gemini_analysis: null,
      },
    },
  ];
}

const rawText = extractText(geminiOut).trim();
let analysis = null;
let status = 'ok';
let errorMessage = null;

if (!rawText) {
  status = 'empty_response';
  errorMessage = 'No text in Gemini response';
} else {
  try {
    const cleaned = rawText
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
    analysis = JSON.parse(cleaned);
  } catch (e) {
    status = 'parse_failed';
    errorMessage = String(e.message || e);
  }
}

const parsed = {
  ...creative,
  gemini_status: status,
  gemini_error: errorMessage,
  gemini_raw_preview: status === 'ok' ? undefined : rawText.slice(0, 1500),
  gemini_analysis: analysis,
};

const staticData = $getWorkflowStaticData('global');
if (!Array.isArray(staticData.geminiParseResults)) {
  staticData.geminiParseResults = [];
}
staticData.geminiParseResults.push(parsed);

return [{ json: parsed }];