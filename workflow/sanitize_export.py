"""Sanitize n8n workflow JSON from MCP get_workflow_details for Cloud import."""
import json
import pathlib
import re
import sys

PLACEHOLDER_CREDENTIALS = {
    "httpHeaderAuth": {"id": "", "name": "Apify API (Header Auth)"},
    "googlePalmApi": {"id": "", "name": "Google Gemini API"},
}


def strip_secrets_from_text(text: str) -> list[str]:
    warnings = []
    if not isinstance(text, str):
        return warnings
    if re.search(r"Bearer\s+[A-Za-z0-9_\-\.]{20,}", text):
        warnings.append("Possible Bearer token in node parameters")
    if re.search(r"AIza[0-9A-Za-z_\-]{20,}", text):
        warnings.append("Possible Google API key in node parameters")
    return warnings


def sanitize_node(node: dict) -> list[str]:
    warnings = []
    params = node.get("parameters") or {}
    for key in ("jsCode", "jsonBody", "url", "text"):
        if key in params:
            warnings.extend(strip_secrets_from_text(params.get(key)))
    creds = node.get("credentials")
    if isinstance(creds, dict):
        for ctype, cref in list(creds.items()):
            if ctype in PLACEHOLDER_CREDENTIALS:
                creds[ctype] = dict(PLACEHOLDER_CREDENTIALS[ctype])
            elif isinstance(cref, dict):
                creds[ctype] = {"id": "", "name": cref.get("name") or ctype}
    node.pop("onError", None)
    return warnings


def main() -> int:
    if len(sys.argv) < 3:
        print("Usage: sanitize_export.py <mcp_workflow_full.json> <out_mysivi_ad_analyzer.json>")
        return 1
    src = pathlib.Path(sys.argv[1])
    out = pathlib.Path(sys.argv[2])
    raw = json.loads(src.read_text(encoding="utf-8"))
    wf = raw.get("workflow", raw)

    all_warnings: list[str] = []
    nodes = []
    for node in wf.get("nodes", []):
        if node.get("type") == "n8n-nodes-base.stickyNote":
            continue
        n = json.loads(json.dumps(node))
        all_warnings.extend(sanitize_node(n))
        nodes.append(n)

    connections = wf.get("connections", {})
    export = {
        "name": wf.get("name", "MySivi Ad Library Analyzer"),
        "nodes": nodes,
        "connections": connections,
        "pinData": {},
        "settings": {
            "executionTimeout": (wf.get("settings") or {}).get("executionTimeout", 900),
            "executionOrder": "v1",
        },
        "meta": {
            "templateCredsSetupCompleted": False,
        },
    }
    out.write_text(json.dumps(export, indent=2), encoding="utf-8")
    print(f"Wrote {out} ({len(nodes)} nodes)")
    for w in sorted(set(all_warnings)):
        print("WARN:", w)
    if all_warnings:
        return 2
    return 0


if __name__ == "__main__":
    raise SystemExit(main())