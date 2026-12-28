"""Read-only verifier for the approved test hostname only.

Running this file requires an already authorized and completed test deployment.
Importing it or running the offline tests does not perform any network request.
"""
from __future__ import annotations

import argparse
import json
from urllib.error import HTTPError
from urllib.parse import quote, urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener

from e7_verify import ROOT, digest, require, verify

ORIGIN = "https://pdf-toolbox-eric-test.pages.dev"
USER_AGENT = "PDFToolBox-E7-AssetVerifier/0.5.0"
MIMES = {
    ".html": {"text/html"},
    ".mjs": {"text/javascript", "application/javascript"},
    ".js": {"text/javascript", "application/javascript"},
    ".wasm": {"application/wasm"},
    ".css": {"text/css"},
    ".svg": {"image/svg+xml"},
    ".json": {"application/json"},
}


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def http_get(path, maximum):
    # Only called with fixed paths from the verified local candidate.
    require(path.startswith("/") and not path.startswith("//"), "invalid asset path")
    url = ORIGIN + path
    parsed = urlsplit(url)
    require(parsed.scheme == "https" and parsed.netloc == "pdf-toolbox-eric-test.pages.dev"
            and not parsed.query and not parsed.fragment, "invalid test origin or URL")
    req = Request(url, method="GET", headers={
        "User-Agent": USER_AGENT,
        "Accept-Encoding": "identity",
        "Cache-Control": "no-cache",
    })
    opener = build_opener(NoRedirect())
    try:
        response = opener.open(req, timeout=45)
    except HTTPError as exc:
        response = exc
    with response:
        require(response.geturl() == url, "unexpected response URL")
        require(response.status in (200, 404), f"HTTP {response.status} {path}")
        length = response.headers.get_all("Content-Length") or []
        require(len(length) <= 1, f"duplicate content length {path}")
        if length:
            require(length[0].isdigit() and int(length[0]) <= maximum,
                    f"invalid response length {path}")
        coding = response.headers.get_all("Content-Encoding") or []
        require(coding in ([], ["identity"]), f"unexpected content encoding {path}")
        data = response.read(maximum + 1)
        require(len(data) <= maximum, f"oversize response {path}")
        return response.status, response.headers, data


def expected_headers(files):
    lines = files["_headers"].decode("utf-8").splitlines()
    require(lines[0] == "/*", "unexpected header profile")
    return dict(line.strip().split(": ", 1) for line in lines[1:] if line.strip())


def check_asset(path, data, policies, getter):
    status, headers, body = getter(path, len(data))
    require(status == 200, f"unexpected HTTP {status} {path}")
    require(len(body) == len(data) and digest(body) == digest(data), f"asset mismatch {path}")
    for name, expected in policies.items():
        values = headers.get_all(name) or []
        require(len(values) == 1 and values[0].strip() == expected,
                f"missing, duplicate or different header {name} {path}")
    key = "/index.html" if path == "/" else path
    for suffix, options in MIMES.items():
        if key.endswith(suffix):
            values = headers.get_all("Content-Type") or []
            require(len(values) == 1 and values[0].split(";", 1)[0].strip().lower() in options,
                    f"unexpected MIME {path}")
    evidence = {"status": status, "content_type": headers.get_all("Content-Type") or [],
                "cache_control": headers.get_all("Cache-Control") or [],
                "age": headers.get_all("Age") or []}
    print(f"PASS {path} {len(body)} {digest(body)} {json.dumps(evidence)}", flush=True)


def asset_sequence(files):
    result = [("/asset-manifest.json", files["asset-manifest.json"])]
    for name, data in sorted(files.items()):
        if name in ("_headers", "asset-manifest.json"):
            continue
        path = "/" if name == "index.html" else "/" + quote(name, safe="/@-._~")
        result.append((path, data))
    require(len(result) == 248, "unexpected public asset count")
    return result


def validated_prefix(files, log):
    """Accept a contiguous, locally preserved, previously checked asset log."""
    rows = [line for line in log.splitlines() if line.startswith("PASS /")]
    expected = asset_sequence(files)
    require(0 < len(rows) < len(expected), "invalid incomplete checkpoint length")
    for (path, data), row in zip(expected, rows):
        _, seen_path, size, sha, metadata = row.split(" ", 4)
        require(seen_path == path and size == str(len(data)) and sha == digest(data)
                and json.loads(metadata)["status"] == 200, "checkpoint asset mismatch")
    return len(rows)


def run(files, getter, prior_log=None):
    policies = expected_headers(files)
    expected = asset_sequence(files)
    start = validated_prefix(files, prior_log) if prior_log is not None else 0
    if start:
        print(f"CONFIRMED previous checkpoint {start}/248", flush=True)
        check_asset("/asset-manifest.json", files["asset-manifest.json"], policies, getter)
    for path, data in expected[start:]:
        check_asset(path, data, policies, getter)
    count = len(expected)
    status, _, body = getter("/_headers", max(65536, len(files["index.html"])))
    require(files["_headers"] not in body, "platform _headers content exposed")
    require(status == 404 or (status == 200 and body == files["index.html"]),
            "unexpected platform _headers response")
    print("PASS _headers not served as raw content", flush=True)
    print(f"PASS {count}/248 public assets; _headers separate", flush=True)


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--verify-test-site", action="store_true",
                   help="perform GET-only verification after test deployment approval")
    p.add_argument("--resume-from-log", type=str, help="explicitly resume a locally verified partial log")
    args = p.parse_args()
    if not args.verify_test_site:
        p.error("no network request without --verify-test-site")
    files = verify(ROOT / "dist")
    if args.resume_from_log:
        from pathlib import Path
        prior_log = Path(args.resume_from_log).read_text()
    else:
        prior_log = None
    run(files, http_get, prior_log)


if __name__ == "__main__":
    main()
