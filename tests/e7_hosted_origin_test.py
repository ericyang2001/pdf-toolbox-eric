"""E7-7 actual test origin and worker checks. Only synthetic PDF, no deployment."""
import http.server
import os
from pathlib import Path
from tempfile import TemporaryDirectory
import threading

import fitz
from playwright.sync_api import sync_playwright, expect
from e7_hosted_support import HOSTED, ORIGIN, allowed_request, launch, hosted_end

if not HOSTED:
    raise SystemExit("no live test without --verify-test-site")

n=0
def check(label, assertion):
    global n
    assert assertion, label
    n += 1
    print("PASS", label, flush=True)


class Parent(http.server.BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass
    def do_GET(self):
        if self.path != "/":
            self.send_error(404)
            return
        body = b"<!doctype html><title>Synthetic local sibling</title><link rel=icon href=data:,>"
        self.send_response(200)
        self.send_header("Content-Type", "text/html")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


with TemporaryDirectory() as tmp:
    pdf = Path(tmp) / "synthetic-origin-probe.pdf"
    d=fitz.open();pg=d.new_page();pg.insert_text((40,60),"SYNTHETIC_PRIVATE_MARKER_ORIGIN");d.save(pdf);d.close()
    server=http.server.ThreadingHTTPServer(("127.0.0.1",0),Parent)
    threading.Thread(target=server.serve_forever,daemon=True).start()
    sibling=f"http://127.0.0.1:{server.server_port}"
    try:
        with sync_playwright() as pw:
            browser=launch(pw.chromium, executable_path=os.environ.get("CHROMIUM_BIN","/tmp/chromium"),
                           args=["--no-sandbox","--disable-dev-shm-usage"])
            print("BROWSER",browser.version,flush=True)
            ctx=browser.new_context(viewport={"width":1280,"height":900},accept_downloads=True)
            bad=[]; requests=[]; workers=[]; errors=[]
            def route(r):
                if allowed_request(r.request,ORIGIN):
                    r.continue_()
                else:
                    bad.append(r.request.url)
                    r.abort()
            ctx.route("**/*",route)
            ctx.on("request",lambda r:requests.append((r.method,r.url,r.post_data)))
            p=ctx.new_page()
            p.on("worker",lambda w:workers.append(w.url))
            p.on("pageerror",lambda e:errors.append(str(e)))
            res=p.goto(ORIGIN+"/",wait_until="domcontentloaded",timeout=90000)
            expect(p.locator("#home-panel")).to_be_visible(timeout=60000)
            print("TLS DETAILS",res.security_details(),flush=True)
            check("actual HTTPS homepage 200 and fixed secure origin",
                  res.status==200 and p.evaluate("(o)=>location.origin===o&&isSecureContext",ORIGIN))
            check("actual homepage frame protections",
                  res.headers.get("x-frame-options")=="DENY" and "frame-ancestors 'none'" in res.headers.get("content-security-policy",""))
            p.locator("#file-input").set_input_files(str(pdf))
            expect(p.locator("#progress-text")).to_contain_text("第 1 / 1 頁",timeout=60000)
            check("actual PDF worker and PDF canvas render",
                  any(w==ORIGIN+"/vendor/pdfjs/pdf.worker.min.mjs" for w in workers)
                  and p.locator("#canvas").evaluate("c=>c.width>0&&c.height>0"))
            check("no external fetch reaches network from hosted page",
                  p.evaluate("async u=>{try{await fetch(u);return false}catch{return true}}",sibling+"/") and not bad)
            p.locator("#clear").click()
            expect(p.locator("#file-list li")).to_have_count(0)
            check("hosted document clear and no uncaught error",
                  p.locator("#canvas").evaluate("c=>c.width===0&&c.height===0") and not errors)
            hosted_end(check,p,bad,requests)
            ctx.close()
            # A separate local origin embeds only the public home page. No source
            # document exists in this context, and no probe is uploaded to Pages.
            ctx=browser.new_context()
            blocked=[]; logs=[]
            def sibling_route(r):
                if r.request.url==sibling+"/" and r.request.method=="GET" and not r.request.post_data:
                    r.continue_()
                elif allowed_request(r.request, ORIGIN):
                    r.continue_()
                else:
                    blocked.append(r.request.url);r.abort()
            ctx.route("**/*",sibling_route)
            p=ctx.new_page();p.on("console",lambda m:logs.append(m.text))
            p.goto(sibling+"/")
            unreadable=p.evaluate("""async url=>{
                const f=document.createElement('iframe');f.src=url;document.body.append(f);
                await new Promise((resolve,reject)=>{const t=setTimeout(()=>reject(Error('frame timeout')),30000);
                    f.onload=()=>{clearTimeout(t);resolve()}});
                try{return !f.contentDocument && !f.contentWindow.document;}catch(e){return e.name==='SecurityError'}
            }""",ORIGIN+"/")
            check("separate-origin embedding has no DOM access",unreadable and not blocked)
            check("browser reports actual frame policy blocking",
                  any(("frame" in msg.lower() or "framing" in msg.lower()) and
                      ("refused" in msg.lower() or "violates" in msg.lower() or "blocked" in msg.lower())
                      for msg in logs))
            ctx.close();browser.close()
    finally:
        server.shutdown()
print("E7_ORIGIN_RESULT",n,"PASS",flush=True)
