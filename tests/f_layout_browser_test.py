"""F V1 layout/notice regression; local only (historical E8 script unchanged)."""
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
assert not HOSTED, "F candidate has not been authorized for hosted deployment"


def check(label, ok=True):
    global n
    assert ok, label
    n += 1
    print("PASS", label, flush=True)


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


expected = ['PDF Tool Box 是免費的純前端工具。選取的 PDF、圖片、檔名及文件操作內容於目前瀏覽器本機處理，沒有文件上傳 API、使用者帳號、資料庫或網站應用程式追蹤統計。', '網站會下載必要的靜態程式與資源。Cloudflare Pages 託管服務可能處理 IP、瀏覽器及一般連線資訊；這與文件上傳不同，並不代表完全匿名。', '程式不將文件、預覽或工作資料寫入本機持久化儲存。清除、回首頁或重新載入會放棄工作區並釋放程式可控制的資源；瀏覽器、作業系統、下載與同步可能另有保存行為，不能保證鑑識級刪除。', '請使用非敏感文件，勿使用真實病患資料或其他機密文件。共享裝置、擴充程式或不可信環境仍可能帶來風險。', '單檔及合計上限為 100,000,000 bytes（100 MB），另有頁數、圖像、記憶體和逾時限制；不能保證所有裝置、惡意或複雜 PDF 皆可處理。', '新增內容是透明圖層，不能安全永久遮蔽、去識別化或修改 PDF 原始文字；請檢查實際輸出，保留原始檔案，不保證原有表單、簽章、附件或互動內容完整保留。', '已驗收 Windows Chrome、iPhone Safari 與 iPad Safari 的既有 0.5.1；Android 尚未實機驗收，iPhone／iPad 未執行實機 100 MB 邊界壓力測試。', '如回報問題，請勿提交私人文件、個人資訊或憑證。']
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
                page.screenshot(path=str(OUT / f"f-layout-home-{w}.png"), full_page=True)
            page.locator("#privacy").click()
            expect(page.locator("#info-dialog")).to_be_visible()
            items = page.locator("#dialog-body ol > li")
            check(f"{w}px privacy has eight decimal numbered policy items",
                  items.all_inner_texts() == expected and page.locator("#dialog-body ol").evaluate("el=>getComputedStyle(el).listStyleType") == "decimal")
            check(f"{w}px privacy modal within viewport", page.locator("#info-dialog").bounding_box()["width"] <= w)
            if w in (1280, 390):
                page.screenshot(path=str(OUT / f"f-layout-privacy-{w}.png"), full_page=True)
            page.locator("#dialog-close").click()
            expect(page.locator("#info-dialog")).not_to_be_visible()
        page.set_viewport_size({"width": 390, "height": 844})
        page.locator("#theme").click()
        check("dark theme retained", page.locator("html").get_attribute("data-theme") == "dark")
        page.locator("#privacy").click()
        check("footer privacy retains all eight numbered items", page.locator("#dialog-body ol > li").all_inner_texts() == expected)
        page.keyboard.press("Escape")
        expect(page.locator("#info-dialog")).not_to_be_visible()
        page.locator("#versions").click()
        check("only original version 1.0.0 and ordinary paragraph retained", page.locator("#dialog-body p").count() == 1 and page.locator("#dialog-body p").first.inner_text().startswith("1.0.0：") and page.locator("#dialog-body ol").count() == 0)
        page.locator("#dialog-close").click()
        page.locator("#licenses").click()
        check("license dialog contains eight links and non-numbered content", page.locator("#dialog-body a").count() == 8 and page.locator("#dialog-body ol").count() == 0)
        check("copyright and third-party scope accurately separated",
              "All rights reserved" in page.locator("#dialog-body").inner_text() and "Fabric 已移除" in page.locator("#dialog-body").inner_text())
        for a in page.locator("#dialog-body a").all():
            href = a.get_attribute("href")
            check("local attribution link " + href, href.startswith("./") and (ROOT / "dist" / href).is_file()
                  and a.get_attribute("rel") == "noopener noreferrer")
        page.locator("#dialog-close").click()
        page.locator("#guide").click()
        check("help includes seven items and V1 scope limitations", page.locator("#dialog-body p").count() == 7 and "不能用於安全遮蔽" in page.locator("#dialog-body").inner_text())
        check("help fits mobile viewport", page.locator("#info-dialog").bounding_box()["width"] <= 390)
        check("footer version 1.0.0", "版本 1.0.0" in page.locator("#version").inner_text())
        page.locator("#dialog-close").click()
        check("no external request or uncaught browser error", not remote and not errors)
        br.close()
finally:
    stop_server(server)
print("F_LAYOUT_RESULT", n, "PASS", flush=True)
