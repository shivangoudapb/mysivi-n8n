import base64
import json
import pathlib
from urllib.parse import parse_qs, unquote, urlparse

root = pathlib.Path(__file__).resolve().parent.parent
ads = json.loads((root / "samples/apify_dataset_top50.json").read_text(encoding="utf-8"))


def parse_efg(url):
    if not url:
        return None
    try:
        q = urlparse(url).query
        efg = parse_qs(q).get("efg", [None])[0]
        if not efg:
            return None
        efg = unquote(efg)
        return json.loads(base64.b64decode(efg).decode("utf-8"))
    except Exception:
        return None


rows = []
rank = 0
for ad in ads:
    if not ad.get("adArchiveID") and not ad.get("adArchiveId"):
        continue
    rank += 1
    snap = ad.get("snapshot") or {}
    title = snap.get("title") or ""
    body = (snap.get("body") or {}).get("text") or ""
    is_cat = "{{product" in title or "{{product" in body
    cards = snap.get("cards") or []
    if not cards:
        rows.append({"rank": rank, "is_catalog_template": is_cat, "media_type": "none"})
        continue
    for card in cards:
        vsd = card.get("videoSdUrl")
        rows.append(
            {
                "rank": rank,
                "ad_id": str(ad.get("adArchiveID")),
                "is_catalog_template": is_cat,
                "media_type": "video" if vsd else "other",
                "video_sd_url": vsd,
                "title": card.get("title") or title,
                "body": card.get("body") or body,
            }
        )

non_cat_ranks = {r["rank"] for r in rows if not r["is_catalog_template"]}
groups = {}
for r in rows:
    if r["is_catalog_template"]:
        continue
    efg = parse_efg(r.get("video_sd_url"))
    aid = str(efg["xpv_asset_id"]) if efg and "xpv_asset_id" in efg else None
    key = f"asset:{aid}" if aid else "copy:fallback"
    groups.setdefault(key, []).append(r)

print(
    json.dumps(
        {
            "ads_scraped": len(non_cat_ranks),
            "asset_rows": len(rows),
            "unique_creatives": len(groups),
            "video_rows": sum(1 for r in rows if r.get("media_type") == "video"),
            "efg_parsed_video_rows": sum(
                1 for r in rows if parse_efg(r.get("video_sd_url"))
            ),
            "asset_id_dedupe_keys": sum(1 for k in groups if k.startswith("asset:")),
            "first_three_library_ids": [
                str(a.get("adArchiveID")) for a in ads[:3] if a.get("adArchiveID")
            ],
        },
        indent=2,
    )
)