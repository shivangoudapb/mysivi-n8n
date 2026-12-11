"""Quick validation of sample data (30 ads from top50 file)."""
import base64
import json
import pathlib
import urllib.parse
from collections import defaultdict

ROOT = pathlib.Path(__file__).resolve().parents[1]
ads = json.loads(
    (ROOT / "samples" / "apify_dataset_top50.json").read_text(encoding="utf-8")
)[:30]


def parse_efg(url):
    if not url:
        return None
    try:
        q = urllib.parse.urlparse(url).query
        efg = urllib.parse.parse_qs(q).get("efg", [None])[0]
        if not efg:
            return None
        efg = urllib.parse.unquote(efg)
        return json.loads(base64.b64decode(efg))
    except Exception:
        return None


records = []
rank = 0
for ad in ads:
    if not (ad.get("adArchiveID") or ad.get("adArchiveId")):
        continue
    rank += 1
    snap = ad.get("snapshot") or {}
    cards = snap.get("cards") or []
    base_title = snap.get("title") or ""
    base_body = (snap.get("body") or {}).get("text") or ""
    is_catalog = "{{product" in base_title or "{{product" in base_body
    if not cards and snap.get("videos"):
        cards = snap["videos"]
    if not cards:
        records.append({"rank": rank, "is_catalog": is_catalog, "media": "none"})
        continue
    for card in cards:
        vs = card.get("videoSdUrl") or card.get("videoHdUrl")
        records.append(
            {
                "rank": rank,
                "is_catalog": is_catalog,
                "media": "video" if vs else "image",
                "video_sd": card.get("videoSdUrl"),
            }
        )

groups = defaultdict(list)
for r in records:
    if r.get("is_catalog"):
        continue
    if r.get("media") != "video":
        continue
    efg = parse_efg(r.get("video_sd"))
    key = (
        f"asset:{efg['xpv_asset_id']}"
        if efg and efg.get("xpv_asset_id") is not None
        else f"copy:{r['rank']}"
    )
    groups[key].append(r)

non_catalog_ranks = {r["rank"] for r in records if not r.get("is_catalog")}
video_rows = [r for r in records if r.get("media") == "video"]
efg_ok = sum(1 for r in video_rows if parse_efg(r.get("video_sd")))

print("input_ads", rank)
print("non_catalog_ad_ranks", len(non_catalog_ranks))
print("asset_rows", len(records))
print("unique_video_creatives", len(groups))
print("first3_ad_ids", [str(a.get("adArchiveID")) for a in ads[:3]])
print("efg_parse_among_video_rows", efg_ok, "/", len(video_rows))