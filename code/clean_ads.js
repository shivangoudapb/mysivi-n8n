// Stage 2 — run once for all items. Copy into n8n Code node "Clean & enrich ads".
const config = $('Workflow Config1').first().json;
const scrapeDateStr = config.scrape_date || $now.toFormat('yyyy-MM-dd');
const scrapeDate = new Date(scrapeDateStr + 'T12:00:00Z');

const ads = $input.all()
  .map((item) => item.json)
  .filter((ad) => ad.adArchiveID || ad.adArchiveId);

function detectLanguage(text) {
  if (!text || typeof text !== 'string') return ['unknown'];
  const langs = [];
  if (/[\u0900-\u097F]/.test(text)) langs.push('devanagari');
  if (/[\u0C80-\u0CFF]/.test(text)) langs.push('kannada');
  if (/[\u0C00-\u0C7F]/.test(text)) langs.push('telugu');
  if (/[\u0B80-\u0BFF]/.test(text)) langs.push('tamil');
  if (/[\u0980-\u09FF]/.test(text)) langs.push('bengali');
  if (/[\u0D00-\u0D7F]/.test(text)) langs.push('malayalam');
  if (/[\u0A80-\u0AFF]/.test(text)) langs.push('gujarati');
  if (/[\u0A00-\u0A7F]/.test(text)) langs.push('punjabi');
  if (/[\u0D80-\u0DFF]/.test(text)) langs.push('sinhala');
  if (langs.length === 0) {
    const lower = text.toLowerCase();
    if (/\b(aap|kya|sirf|mein|shuru|bolo|english)\b/.test(lower)) langs.push('hinglish_latin');
    else if (/\b(korun|theke|taka|bhai)\b/.test(lower)) langs.push('bengali_latin');
    else langs.push('latin');
  }
  return langs;
}

function storeFromUrl(url) {
  if (!url) return 'unknown';
  const u = String(url).toLowerCase();
  if (u.includes('play.google.com')) return 'play';
  if (u.includes('itunes.apple.com') || u.includes('apps.apple.com')) return 'apple';
  return 'unknown';
}

function pickCopy(snap, card) {
  const title = (card && card.title) || snap.title || '';
  const body = (card && card.body) || snap.body?.text || '';
  const cta = (card && card.ctaText) || snap.ctaText || '';
  const linkUrl = (card && card.linkUrl) || snap.linkUrl || '';
  return { title, body, cta_button: cta, link_url: linkUrl };
}

const records = [];
let rank = 0;

for (const ad of ads) {
  rank += 1;
  const adId = String(ad.adArchiveID || ad.adArchiveId);
  const snap = ad.snapshot || {};
  const baseTitle = snap.title || '';
  const baseBody = snap.body?.text || '';
  const isCatalog =
    baseTitle.includes('{{product') || baseBody.includes('{{product');

  const startUnix = ad.startDate;
  let startDate = null;
  let daysRunning = null;
  if (startUnix) {
    const sd = new Date(startUnix * 1000);
    startDate = sd.toISOString().slice(0, 10);
    daysRunning = Math.max(
      0,
      Math.floor((scrapeDate.getTime() - sd.getTime()) / 86400000),
    );
  }

  const platforms = ad.publisherPlatform || [];
  const pageName = ad.pageName || snap.pageName || '';
  const pageLikes = snap.pageLikeCount ?? null;
  const languageGuess = detectLanguage(baseTitle + ' ' + baseBody);

  const mediaSources = [];
  const cards = Array.isArray(snap.cards) ? snap.cards : [];
  cards.forEach((card, idx) => {
    mediaSources.push({ card, cardIndex: idx, source: 'cards' });
  });
  if (mediaSources.length === 0 && Array.isArray(snap.videos)) {
    snap.videos.forEach((vid, idx) => {
      mediaSources.push({ card: vid, cardIndex: idx, source: 'videos' });
    });
  }
  if (mediaSources.length === 0 && Array.isArray(snap.images)) {
    snap.images.forEach((img, idx) => {
      mediaSources.push({ card: img, cardIndex: idx, source: 'images' });
    });
  }

  if (mediaSources.length === 0) {
    const copy = pickCopy(snap, null);
    records.push({
      json: {
        ad_id: adId,
        rank,
        page_name: pageName,
        page_likes: pageLikes,
        start_date: startDate,
        days_running: daysRunning,
        platforms,
        platform_count: platforms.length,
        store: storeFromUrl(copy.link_url),
        display_format: snap.displayFormat || '',
        title: copy.title,
        body: copy.body,
        cta_button: copy.cta_button,
        link_url: copy.link_url,
        media_type: 'none',
        video_sd_url: null,
        video_hd_url: null,
        preview_image_url: null,
        card_index: null,
        language_guess: languageGuess,
        is_catalog_template: isCatalog,
        scrape_date: scrapeDateStr,
      },
    });
    continue;
  }

  for (const { card, cardIndex, source } of mediaSources) {
    const copy = pickCopy(snap, card);
    const videoSd = card.videoSdUrl || card.video_sd_url || null;
    const videoHd = card.videoHdUrl || card.video_hd_url || null;
    const preview =
      card.videoPreviewImageUrl ||
      card.resizedImageUrl ||
      card.originalImageUrl ||
      null;

    let mediaType = 'unknown';
    if (videoSd || videoHd) mediaType = 'video';
    else if (card.originalImageUrl || card.resizedImageUrl) mediaType = 'image';

    records.push({
      json: {
        ad_id: adId,
        rank,
        page_name: pageName,
        page_likes: pageLikes,
        start_date: startDate,
        days_running: daysRunning,
        platforms,
        platform_count: platforms.length,
        store: storeFromUrl(copy.link_url),
        display_format: snap.displayFormat || '',
        title: copy.title,
        body: copy.body,
        cta_button: copy.cta_button,
        link_url: copy.link_url,
        media_type: mediaType,
        video_sd_url: videoSd,
        video_hd_url: videoHd,
        preview_image_url: preview,
        card_index: cardIndex,
        media_source: source,
        language_guess: detectLanguage(copy.title + ' ' + copy.body),
        is_catalog_template: isCatalog,
        scrape_date: scrapeDateStr,
      },
    });
  }
}

return records;