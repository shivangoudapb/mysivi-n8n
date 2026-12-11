"""Inject Patterns section into exec-14 HTML using results JSON (8/8 run)."""
import json
import pathlib
import sys


def avg(nums):
    v = [n for n in nums if isinstance(n, (int, float))]
    return sum(v) / len(v) if v else None


def build_insights(analysed, rows):
    obs = []
    if len(analysed) < 2:
        return obs
    reveal = [
        {
            "rank": r["best_rank"],
            "sec": (r.get("gemini_analysis") or {}).get("product_reveal_second"),
        }
        for r in analysed
    ]
    reveal = [x for x in reveal if isinstance(x["sec"], (int, float))]
    if len(reveal) >= 3:
        early = [x for x in reveal if x["sec"] <= 12]
        late = [x for x in reveal if x["sec"] >= 20]
        if early and late:
            e, l = avg([x["rank"] for x in early]), avg([x["rank"] for x in late])
            obs.append(
                f"Product reveal timing: {len(early)} creatives by ≤12s (avg best_rank {e:.1f}) "
                f"vs {len(late)} at ≥20s (avg best_rank {l:.1f})."
            )
    oy = [
        r
        for r in analysed
        if (r.get("gemini_analysis") or {}).get("body", {}).get("offer_present") is True
    ]
    on = [
        r
        for r in analysed
        if (r.get("gemini_analysis") or {}).get("body", {}).get("offer_present") is False
    ]
    if oy and on:
        obs.append(
            f"Offers: {len(oy)} with explicit offer (avg rank {avg([r['best_rank'] for r in oy]):.1f}) "
            f"vs {len(on)} without ({avg([r['best_rank'] for r in on]):.1f})."
        )
    call = 0
    for r in analysed:
        hook = (r.get("gemini_analysis") or {}).get("hook") or {}
        ht = str(hook.get("hook_type", "")).lower()
        spoken = str(hook.get("first_3s_spoken", "")).lower()
        if "call" in ht or "phone" in ht or "hello" in spoken or "eavesdrop" in ht:
            call += 1
    if call:
        obs.append(
            f"Hook format: {call} of {len(analysed)} use phone-call / eavesdrop-style openings."
        )
    tm = max(analysed, key=lambda r: r.get("market_score", 0))
    tc = max(analysed, key=lambda r: r.get("creative_score", 0) or 0)
    if tm["creative_id"] != tc["creative_id"]:
        obs.append(
            f"Score tension: top market {tm['creative_id']} (rank {tm['best_rank']}) vs "
            f"top creative rubric {tc['creative_id']} (creative_score {tc.get('creative_score')})."
        )
    failed = [r for r in rows if r.get("selected_for_gemini") and r.get("gemini_status") != "ok"]
    if failed:
        obs.append(f"{len(failed)} selected creatives not scored in this run.")
    return obs[:6]


def esc(s):
    return (
        str(s)
        .replace("&", "&amp;")
        .replace("<", "&lt;")
        .replace(">", "&gt;")
        .replace('"', "&quot;")
    )


def main():
    exec_path = pathlib.Path(sys.argv[1])
    out_dir = pathlib.Path(sys.argv[2])
    d = json.loads(exec_path.read_text(encoding="utf-8"))
    build = d["data"]["resultData"]["runData"]["Build HTML report"][-1]["data"]["main"][0][0][
        "json"
    ]
    html = build["report_html"]
    rows = build["results_json"]
    analysed = [r for r in rows if r.get("analysed")]
    obs = build_insights(analysed, rows)
    block = "<h2>Patterns (this run)</h2><ul>" + "".join(f"<li>{esc(o)}</li>" for o in obs) + "</ul>"
    if "Patterns (this run)" not in html:
        html = html.replace("<h2>Limitations</h2>", block + "\n  <h2>Limitations</h2>")
    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / "mysivi_ad_analysis_results.json").write_text(
        json.dumps(rows, indent=2), encoding="utf-8"
    )
    (out_dir / "mysivi_ad_analysis_report.html").write_text(html, encoding="utf-8")
    print(f"Wrote report with {len(analysed)} analysed, {len(obs)} insights")


if __name__ == "__main__":
    main()