"""Shared browser test support; hosted access is opt-in and fixed to one test origin."""
from pathlib import Path
import json
import sys
import threading
from urllib.parse import urlsplit
from urllib.request import getproxies

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from e7_live_verify import ORIGIN
from e7_verify import verify

args = sys.argv[1:]
if args not in ([], ["--verify-test-site"]):
    raise SystemExit("usage: test_script.py [--verify-test-site]")
HOSTED = bool(args)
PUBLIC = {"/", "/asset-manifest.json"} | {
    "/" + item["path"] for item in json.loads((ROOT / "dist" / "asset-manifest.json").read_text())
    if item["path"] not in ("_headers", "index.html")
}
if HOSTED:
    verify(ROOT / "dist")


def start_server(factory):
    if HOSTED:
        return None, ORIGIN
    server = factory()
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server, f"http://127.0.0.1:{server.server_port}"


def stop_server(server):
    if server:
        server.shutdown()


def launch(engine, executable_path=None, args=None):
    kwargs = {"headless": True}
    if executable_path:
        kwargs["executable_path"] = executable_path
    if args:
        kwargs["args"] = args
    if HOSTED:
        proxy = getproxies().get("https")
        if proxy:
            # Use the execution environment's configured transport, not a custom proxy.
            kwargs["proxy"] = {"server": proxy, "bypass": "localhost,127.0.0.1"}
    return engine.launch(**kwargs)


def allowed_request(request, origin):
    if not HOSTED:
        return request.url.startswith(origin + "/")
    parts = urlsplit(request.url)
    return (origin == ORIGIN and parts.scheme == "https"
            and parts.netloc == "pdf-toolbox-eric-test.pages.dev"
            and parts.path in PUBLIC and not parts.query and not parts.fragment
            and request.method == "GET" and not request.post_data
            and "SYNTHETIC_PRIVATE_MARKER" not in request.url
            and "local-private-" not in request.url)


def hosted_end(check, page, bad, requests):
    if not HOSTED:
        return
    check("hosted context uses fixed secure test origin",
          page.evaluate("(origin)=>location.origin===origin&&isSecureContext", ORIGIN))
    check("hosted full sequence only known static GET paths and no payload",
          not bad and bool(requests) and all(
              m == "GET" and not body and urlsplit(u).scheme == "https"
              and urlsplit(u).netloc == "pdf-toolbox-eric-test.pages.dev"
              and urlsplit(u).path in PUBLIC and not urlsplit(u).query and not urlsplit(u).fragment
              and "SYNTHETIC_PRIVATE_MARKER" not in u and "local-private-" not in u
              for m, u, body in requests))
    check("hosted full sequence no app persistence or SW control",
          page.evaluate("""async()=>localStorage.length===0&&sessionStorage.length===0
                    &&(await indexedDB.databases()).length===0&&(await caches.keys()).length===0
                    &&(await navigator.serviceWorker.getRegistrations()).length===0
                    &&navigator.serviceWorker.controller===null"""))
    print("HOSTED OBSERVED REQUESTS", len(requests),
          json.dumps(sorted({urlsplit(u).path for _, u, _ in requests})), flush=True)
