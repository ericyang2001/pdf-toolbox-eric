"""E8 layout and accessibility regression, local by default."""
from pathlib import Path
from functools import partial
import http.server
import os
from playwright.sync_api import sync_playwright, expect
from e7_hosted_support import HOSTED, start_server, stop_server, launch, allowed_request

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / ".tmp"
OUT.mkdir(exist_ok=True)
n = 0


def check(label, ok=True):
    global n
    assert ok, label
    n += 1
    print("PASS", label, flush=True)


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


expected = [
    '此版本只使用本機選取的檔案，沒有上傳 API、追蹤或帳號。',
    'PDF 內容、檔名、預覽及工作資料不寫入 LocalStorage、IndexedDB 或 Service Worker Cache。清除檔案、回首頁或離開網頁後，工作資源將被釋放。',
    '網站託管服務仍可能處理連線資訊，例如 IP。瀏覽器或作業系統底層暫存並不受網站完全控制，無法保證鑑識等級抹除。',
    '這是開發預覽；不建議使用敏感或病患個資文件。正式隱私驗收尚未完成。',
]
server, origin = start_server(lambda: http.server.ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(ROOT / "dist"))))
try:
    with sync_playwright() as pw:
        br = launch(pw.chromium, executable_path=os.environ.get("CHROMIUM_BIN", "/tmp/chromium"), args=["--no-sandbox", "--disable-dev-shm-usage"])
        ctx = br.new_context()
        remote = []
        errors = []
        def route(r):
            if allowed_request(r.request, origin):
                r.continue_()
            else:
                remote.append(r.request.url)
                r.abort()
        ctx.route("**/*", route)
        page = ctx.new_page()
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(origin + "/")
        expect(page.get_by_role("heading", name="開啟文件")).to_be_visible()
        check("home intro and hero art removed", page.locator(".hero,.hero-art").count() == 0)
        check("first visible homepage heading is semantic h1", page.locator("#home-panel h1").inner_text() == "開啟文件")
        for w, h in [(1280, 900), (768, 1024), (390, 844), (320, 568)]:
            page.set_viewport_size({"width": w, "height": h})
            expect(page.locator("#choose-home")).to_be_visible()
            check(f"{w}px enlarged drop area at least 188px", page.locator("#dropzone").bounding_box()["height"] >= 188)
            check(f"{w}px larger upload button at least 52px", page.locator("#choose-home").bounding_box()["height"] >= 52)
            names = page.locator("#home-panel .tool-card strong")
            sizes = names.evaluate_all("els=>els.map(el=>parseFloat(getComputedStyle(el).fontSize))")
            check(f"{w}px all six tool titles enlarged", len(sizes) == 6 and min(sizes) >= (20 if w > 760 else 18))
            check(f"{w}px no horizontal overflow", page.evaluate("document.documentElement.scrollWidth<=innerWidth"))
            if w in (1280, 390):
                page.screenshot(path=str(OUT / f"layout-home-{w}.png"), full_page=True)
            page.locator("#privacy-top").click()
            expect(page.locator("#info-dialog")).to_be_visible()
            items = page.locator("#dialog-body ol > li")
            check(f"{w}px privacy has four decimal numbered items, unchanged wording",
                  items.all_inner_texts() == expected and page.locator("#dialog-body ol").evaluate("el=>getComputedStyle(el).listStyleType") == "decimal")
            check(f"{w}px privacy modal within viewport", page.locator("#info-dialog").bounding_box()["width"] <= w)
            if w in (1280, 390):
                page.screenshot(path=str(OUT / f"layout-privacy-{w}.png"), full_page=True)
            page.locator("#dialog-close").click()
            expect(page.locator("#info-dialog")).not_to_be_visible()
        page.set_viewport_size({"width": 390, "height": 844})
        page.locator("#theme").click()
        check("dark theme retained", page.locator("html").get_attribute("data-theme") == "dark")
        page.locator("#privacy").click()
        check("footer privacy uses same four numbered items", page.locator("#dialog-body ol > li").all_inner_texts() == expected)
        page.keyboard.press("Escape")
        expect(page.locator("#info-dialog")).not_to_be_visible()
        page.locator("#versions").click()
        check("version 0.5.1 present and ordinary paragraphs retained", page.locator("#dialog-body p").first.inner_text().startswith("0.5.1：") and page.locator("#dialog-body ol").count() == 0)
        page.locator("#dialog-close").click()
        page.locator("#licenses").click()
        check("licenses retain three links and non-numbered content", page.locator("#dialog-body a").count() == 3 and page.locator("#dialog-body ol").count() == 0)
        page.locator("#dialog-close").click()
        check("no external request or uncaught browser error", not remote and not errors)
        br.close()
finally:
    stop_server(server)
print("E8_LAYOUT_RESULT", n, "PASS", flush=True)
