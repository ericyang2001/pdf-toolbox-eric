"""V1 UI maintenance acceptance: real synthetic PDFs, local Chromium only."""
from functools import partial
from pathlib import Path
import http.server
import tempfile
import os
import fitz
from playwright.sync_api import sync_playwright, expect
from e7_hosted_support import HOSTED, start_server, stop_server, launch, allowed_request

assert not HOSTED
ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / '.tmp'
OUT.mkdir(exist_ok=True)
count = 0

def check(label, ok):
    global count
    assert ok, label
    count += 1
    print('PASS', label, flush=True)

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args): pass

def fixture(path):
    with fitz.open() as doc:
        for i, (w,h) in enumerate([(595,842),(842,595),(300,1200),(1200,300),(600,800)]):
            p = doc.new_page(width=w,height=h)
            p.insert_text((20,35),f'SYNTHETIC PAGE {i+1}',fontsize=12)
            p.draw_rect(fitz.Rect(10,10,w-10,h-10),color=(0,.5,.25),width=3)
            p.draw_rect(fitz.Rect(w-25,h-25,w-12,h-12),fill=(0,.5,.25))
            if i==4: p.set_rotation(90)
        doc.save(path)

server, origin = start_server(lambda: http.server.ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT/'dist'))))
try:
    with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
        src = Path(tmp)/'synthetic.pdf'
        fixture(src)
        br = launch(pw.chromium, executable_path=os.environ.get('CHROMIUM_BIN','/tmp/chromium'),args=['--no-sandbox','--disable-dev-shm-usage'])
        ctx = br.new_context(viewport={'width':1280,'height':900})
        errors, remote = [], []
        def route(r):
            if allowed_request(r.request,origin): r.continue_()
            else:
                remote.append(r.request.url); r.abort()
        ctx.route('**/*',route)
        page = ctx.new_page()
        page.on('pageerror', lambda e: errors.append(str(e)))
        def el(id): return page.locator('#'+id)
        def click(id): el(id).click()
        def note(id,text): expect(el(id)).to_have_text(text,timeout=60000)
        def home():
            click('floating-home')
            expect(el('home-panel')).to_be_visible()
            expect(el('floating-home')).to_be_hidden()
            check('home resets view and hides floating control', page.evaluate('scrollY===0') and el('home').evaluate('e=>e===document.activeElement'))
        def fixed():
            expect(el('floating-home')).to_be_visible()
            b=el('floating-home').bounding_box()
            vp=page.viewport_size
            check('floating icon fixed at viewport bottom right',
                  abs((vp['width']-b['x']-b['width'])-16)<2 and abs((vp['height']-b['y']-b['height'])-16)<2 and
                  el('floating-home').evaluate("e=>getComputedStyle(e).position==='fixed' && !e.textContent.trim()"))
        def fit(area,canvas,name):
            expect(el(canvas)).to_be_visible()
            result=el(area).evaluate("""(a,cid)=>{
                const c=document.getElementById(cid), ar=a.getBoundingClientRect(), r=c.getBoundingClientRect();
                const cs=getComputedStyle(a);
                return {noScroll:a.scrollWidth<=a.clientWidth+1 && a.scrollHeight<=a.clientHeight+1 && a.scrollTop===0 && a.scrollLeft===0,
                  inside:r.left>=ar.left+parseFloat(cs.paddingLeft)-1 && r.right<=ar.right-parseFloat(cs.paddingRight)+1 &&
                  r.top>=ar.top+parseFloat(cs.paddingTop)-1 && r.bottom<=ar.bottom-parseFloat(cs.paddingBottom)+1,
                  ratio:Math.abs(r.width/r.height/(c.width/c.height)-1)<.015,
                  actual:c.width>0 && c.height>0 && r.width>0 && r.height>0,
                  centered:Math.abs((r.left+r.right)-(ar.left+ar.right))<2 && Math.abs((r.top+r.bottom)-(ar.top+ar.bottom))<2};
            }""",canvas)
            check(name+' entire PDF page inside viewport, centered, original aspect, no scrollbar',all(result.values()))
        def all_sizes(area,canvas,name):
            for w,h in [(1280,900),(768,1024),(390,844),(320,568),(844,390),(1920,1080)]:
                page.set_viewport_size({'width':w,'height':h})
                fit(area,canvas,f'{name} {w}x{h}')
                fixed()
            page.set_viewport_size({'width':1280,'height':900})
        page.goto(origin+'/')
        expect(el('home-panel')).to_be_visible()
        check('privacy top removed, footer still present',el('privacy-top').count()==0 and el('privacy').count()==1)
        click('privacy');check('privacy unchanged eight items',el('dialog-body').locator('ol li').count()==8);click('dialog-close')
        click('versions');check('exact original V1 entry only',el('dialog-body').locator('p').all_inner_texts()==['1.0.0：V1 功能定稿；完善隱私、安全、使用說明與第三方授權資訊，保留既有本機處理與綠色介面。'])
        check('no edit or login controls',el('info-dialog').locator('input,textarea,form').count()==0 and el('info-dialog').locator('button').count()==1)
        click('dialog-close')
        check('footer unchanged version',el('version').inner_text().startswith('版本 1.0.0'))
        expect(el('floating-home')).to_be_hidden()
        # Main preview remains scrollable and zoomable; floating control uses existing cleanup.
        el('file-input').set_input_files(str(src))
        expect(el('progress-text')).to_contain_text('第 1 / 5 頁',timeout=60000)
        fixed();home()
        check('main preview cleared',el('canvas').evaluate('c=>c.width===0') and el('file-list').locator('li').count()==0)
        # Manager outputs: actual portrait, landscape, very tall, very wide, rotated.
        click('manager-card');fixed()
        el('mgr-input').set_input_files(str(src))
        expect(el('mgr-count')).to_contain_text('5 頁',timeout=60000)
        click('mgr-generate');note('mgr-preview-status','實際輸出第 1 / 5 頁')
        all_sizes('mgr-preview-area','mgr-preview-canvas','manager portrait')
        el('mgr-preview-panel').scroll_into_view_if_needed()
        page.screenshot(path=str(OUT/'v1-maintenance-manager.png'))
        for i in range(2,6):
            click('mgr-preview-next');note('mgr-preview-status',f'實際輸出第 {i} / 5 頁')
            fit('mgr-preview-area','mgr-preview-canvas',f'manager page {i}')
        home();check('manager output cleared',el('mgr-preview-canvas').evaluate('c=>c.width===0') and el('mgr-results').locator('.result-row').count()==0)
        # Content editing actual output.
        click('editor-card');fixed();el('ed-file').set_input_files(str(src))
        expect(el('ed-add-text')).to_be_enabled(timeout=60000)
        el('ed-text').fill('Synthetic edit')
        click('ed-add-text')
        click('ed-generate');note('ed-output-status','實際輸出第 1 / 5 頁')
        all_sizes('ed-output-area','ed-output-canvas','editor portrait')
        click('ed-output-next');note('ed-output-status','實際輸出第 2 / 5 頁')
        fit('ed-output-area','ed-output-canvas','editor landscape')
        home();check('editor output cleared',el('ed-output-canvas').evaluate('c=>c.width===0') and not el('ed-output').is_visible())
        # Document tools real PDF output.
        click('compress-card');fixed();el('dt-pdf').set_input_files(str(src))
        expect(el('dt-generate')).to_be_enabled(timeout=60000)
        click('dt-generate');note('dt-preview-status','實際輸出第 1 / 5 頁')
        all_sizes('dt-preview-area','dt-preview-canvas','document tools portrait')
        click('dt-preview-next');note('dt-preview-status','實際輸出第 2 / 5 頁')
        fit('dt-preview-area','dt-preview-canvas','document tools landscape')
        home();check('document tools output cleared',el('dt-preview-canvas').evaluate('c=>c.width===0') and not el('dt-output').is_visible())
        for card in ['convert-card','document-card']:
            click(card);fixed();home()
        page.set_viewport_size({'width':390,'height':844})
        click('theme');click('manager-card');fixed()
        check('theme remains dark',page.locator('html').get_attribute('data-theme')=='dark')
        home()
        check('no external requests or page errors',not errors and not remote)
        check('no browser persistence added',page.evaluate("async()=>localStorage.length===0&&sessionStorage.length===0&&(await indexedDB.databases()).length===0&&(await caches.keys()).length===0"))
        br.close()
finally:
    stop_server(server)
print('V1_UI_MAINTENANCE_RESULT',count,'PASS',flush=True)
