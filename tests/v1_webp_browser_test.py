"""Local-only WebP maintenance acceptance. All images/PDFs are synthetic."""
from pathlib import Path
from functools import partial
import hashlib, http.server, json, os, struct, tempfile
from urllib.parse import urlsplit
from PIL import Image, ImageDraw, ImageCms, ImageOps
import fitz
from playwright.sync_api import sync_playwright, expect
from e7_hosted_support import HOSTED, start_server, stop_server, launch

assert not HOSTED, "requires separately authorized hosted adaptation"
ROOT=Path(__file__).resolve().parents[1]
ENGINE=os.environ.get('WEBP_TEST_ENGINE','chromium')
assert ENGINE in ('chromium','firefox','webkit')
# Opt in only after reproducing the same PDF-file I/O failure on the
# exact released baseline and the candidate in this WPE environment.
WPE_BASELINE_LIMITATION=ENGINE=='webkit' and os.environ.get('WEBP_WPE_SCOPE_LIMITATION')=='confirmed'
passed=0
def check(label, ok=True):
    global passed
    assert ok, label
    passed+=1
    print("PASS", label, flush=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
def pixel(page,x,y):
    p=page.get_pixmap(alpha=False,annots=False)
    return p.pixel(int(x*p.width),int(y*p.height))
def xobject_size(page):
    imgs=page.get_images(full=True)
    assert len(imgs)==1, imgs
    return tuple(imgs[0][2:4])
def digest(path): return hashlib.sha256(path.read_bytes()).hexdigest()
def riff(name,payload):
    data=b'WEBP'+name+struct.pack('<I',len(payload))+payload+b'\0'*(len(payload)%2)
    return b'RIFF'+struct.pack('<I',len(data))+data

with tempfile.TemporaryDirectory() as tmp:
    t=Path(tmp)
    scan=Image.new('RGB',(1083,1536),'white')
    d=ImageDraw.Draw(scan);d.rectangle((40,40,1040,260),fill=(25,110,65))
    d.text((80,100),'SYNTHETIC IMAGE - NO PERSONAL DATA',fill='white')
    for y in range(320,1500,42):d.line((70,y,1010,y),fill=(20,20,20),width=4)
    scan.save(t/'scan.webp',quality=92)
    Image.new('RGB',(160,80),(30,90,230)).save(t/'lossless.webp',lossless=True)
    alpha=Image.new('RGBA',(160,80),(0,0,0,0))
    ImageDraw.Draw(alpha).rectangle((80,0,159,79),fill=(230,30,30,255))
    alpha.save(t/'alpha.webp',quality=95)
    alpha.save(t/'alpha-lossless.webp',lossless=True)
    Image.new('RGB',(80,160),(30,200,50)).save(t/'legacy.png')
    Image.new('RGB',(160,80),(220,30,180)).save(t/'legacy.jpg',quality=95)
    exif=Image.Exif();exif[274]=6
    Image.new('RGB',(160,80),(20,200,180)).save(t/'orientation.webp',lossless=True,exif=exif)
    quadrants=Image.new('RGB',(160,80))
    for i,color in enumerate([(230,20,20),(20,230,20),(20,20,230),(225,225,20)]):
        x=(i%2)*80;y=(i//2)*40;ImageDraw.Draw(quadrants).rectangle((x,y,x+79,y+39),fill=color)
    for orientation in range(1,9):
        tag=Image.Exif();tag[274]=orientation
        quadrants.save(t/f'orientation-{orientation}.webp',lossless=True,exif=tag)
    profile=ImageCms.ImageCmsProfile(ImageCms.createProfile('sRGB')).tobytes()
    Image.new('RGB',(64,32),(200,120,30)).save(t/'metadata.webp',lossless=True,icc_profile=profile,xmp=b'<xmp>synthetic</xmp>')
    alpha.save(t/'animated.webp',save_all=True,append_images=[Image.new('RGBA',(160,80),(20,220,20,255))],duration=100,loop=0)
    Image.new('RGB',(4000,4000),(30,90,230)).save(t/'exact16.webp',lossless=True)
    (t/'truncated.webp').write_bytes((t/'scan.webp').read_bytes()[:-1])
    def dimensions(w,h):return b'\x2f'+struct.pack('<I',(w-1)|((h-1)<<14))+b'\0'
    (t/'overpixels.webp').write_bytes(riff(b'VP8L',dimensions(4000,4001)))
    (t/'overedge.webp').write_bytes(riff(b'VP8L',dimensions(8193,1)))
    (t/'invalid-stream.webp').write_bytes(riff(b'VP8L',dimensions(64,32)))
    (t/'fake.webp').write_bytes(b'<svg xmlns="http://example.invalid">SYNTHETIC</svg>')
    with open(t/'overbytes.webp','wb') as out:out.write((t/'scan.webp').read_bytes());out.truncate(10_000_001)
    original={p:digest(p) for p in t.glob('*') if p.name!='overbytes.webp'}
    allowed={'/','/asset-manifest.json'}|{'/'+x['path'] for x in json.loads((ROOT/'dist'/'asset-manifest.json').read_text()) if x['path'] not in ('index.html','_headers')}
    server,origin=start_server(lambda:http.server.ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT/'dist'))))
    try:
      with sync_playwright() as pw:
        if ENGINE=='chromium':
            browser=launch(pw.chromium,executable_path=os.environ.get('CHROMIUM_BIN','/tmp/chromium'),args=['--no-sandbox','--disable-dev-shm-usage'])
        elif ENGINE=='webkit' and os.environ.get('WEBP_WEBKIT_EXECUTABLE'):
            # Optional official bundled WPE headless launcher on Linux;
            # does not require the separate headed GTK browser.
            browser=launch(pw.webkit,executable_path=os.environ['WEBP_WEBKIT_EXECUTABLE'])
        else:browser=launch(getattr(pw,ENGINE))
        print('WEBP_BROWSER_ENGINE',ENGINE,browser.version,flush=True)
        ctx=browser.new_context(viewport={'width':1280,'height':900},accept_downloads=True)
        req=[];blocked=[];errors=[]
        def route(r):
            q=r.request;u=urlsplit(q.url)
            if q.method=='GET' and not q.post_data and q.url==origin+u.path and u.path in allowed:r.continue_()
            else:blocked.append(q.url);r.abort()
        ctx.route('**/*',route)
        ctx.on('request',lambda r:req.append((r.method,r.url,r.post_data)))
        page=ctx.new_page();page.on('pageerror',lambda e:errors.append(str(e)))
        def e(id):return page.locator('#'+id)
        def click(id):e(id).click()
        def photos(*names):e('dt-images').set_input_files([str(t/n) for n in names])
        def count(n):expect(e('dt-source-list').locator('li')).to_have_count(n)
        def status(s):expect(e('dt-status')).to_contain_text(s,timeout=15000)
        def start():
            page.goto(origin+'/');click('convert-card');page.locator('[data-dt-mode="images-pdf"]').click()
        def generate(n):
            click('dt-generate')
            expect(e('dt-preview-status')).to_have_text(f'實際輸出第 1 / {n} 頁',timeout=120000)
            with page.expect_download() as dl:page.get_by_role('button',name='工具下載輸出 1',exact=True).click()
            return Path(dl.value.path()).read_bytes()
        start()
        check('WebP picker and explicit static-format notice','image/webp' in e('dt-images').get_attribute('accept') and '靜態 WebP' in page.locator('[data-dt-options="images-pdf"]').inner_text())
        for name,msg in [('animated.webp','不支援動畫 WebP'),('truncated.webp','WebP 圖片格式無效'),('overpixels.webp','1,600 萬像素'),('overedge.webp','8192 px'),('overbytes.webp','最多 10 MB'),('fake.webp','僅支援有效')]:
            photos(name);status(msg);count(0);check(name+' rejected before generation',e('dt-generate').is_disabled())
        photos('lossless.webp','animated.webp');status('不支援動畫 WebP');count(0);check('mixed valid and animated batch is atomic')
        photos('invalid-stream.webp');count(1);click('dt-generate');status('WebP 圖片無法解碼');check('header-valid invalid bitstream fails safely',not e('dt-output').is_visible());click('dt-clear');count(0)
        photos('scan.webp','lossless.webp','alpha.webp','alpha-lossless.webp','legacy.png','legacy.jpg','orientation.webp','metadata.webp');count(8)
        status('已加入 8 張圖片');check('mixed WebP encodings with legacy PNG/JPEG admitted')
        data=generate(8)
        with fitz.open(stream=data,filetype='pdf') as pdf:
            assert len(pdf)==8
            assert abs(pdf[0].rect.width-595.28)<.1 and abs(pdf[0].rect.height-841.89)<.1
            assert pdf[1].rect.width>pdf[1].rect.height
            check('A4 orientation and eight pages correct')
            check('document-sized WebP original raster pixel dimensions retained',xobject_size(pdf[0])==(1083,1536))
            c=pixel(pdf[0],.5,.12);check('synthetic document green header survives actual PDF output',c[1]>c[0]+40 and c[1]>c[2]+20)
            c=pixel(pdf[1],.5,.5);check('lossless WebP actual content',c[2]>190 and c[0]<70)
            for i in [2,3]:
                left,right=pixel(pdf[i],.27,.5),pixel(pdf[i],.73,.5)
                check('transparent region is white and opaque region red in actual PDF '+str(i),min(left)>240 and right[0]>190 and right[1]<80 and right[2]<80)
                check('transparent WebP embedded via PNG soft mask '+str(i),pdf[i].get_images(full=True)[0][1]>0)
            check('legacy PNG content retained',pixel(pdf[4],.5,.5)[1]>160)
            c=pixel(pdf[5],.5,.5);check('legacy JPEG content retained',c[0]>170 and c[2]>130)
            check('Exif orientation normalized explicitly and PDF geometry correct',pdf[6].rect.width<pdf[6].rect.height and xobject_size(pdf[6])==(80,160))
            c=pixel(pdf[7],.5,.5);check('ICC/XMP extended static WebP actual content',c[0]>160 and c[1]>75 and c[2]<80)
        (t/'output.pdf').write_bytes(data)
        click('dt-preview-next');expect(e('dt-preview-status')).to_have_text('實際輸出第 2 / 8 頁');check('PDF preview supports page navigation')
        e('dt-paper').select_option('ratio');data=generate(8)
        with fitz.open(stream=data,filetype='pdf') as pdf:
            check('original ratio correct for document and landscape WebP',abs(pdf[0].rect.width/pdf[0].rect.height-1083/1536)<.002 and abs(pdf[1].rect.width/pdf[1].rect.height-2)<.002)
        click('dt-clear')
        e('dt-paper').select_option('ratio')
        photos(*(f'orientation-{i}.webp' for i in range(1,9)));count(8);data=generate(8)
        with fitz.open(stream=data,filetype='pdf') as pdf:
            for i,p in enumerate(pdf,1):
                with Image.open(t/f'orientation-{i}.webp') as im:ref=ImageOps.exif_transpose(im).convert('RGB')
                assert xobject_size(p)==ref.size
                for x,y in [(.25,.25),(.75,.25),(.25,.75),(.75,.75)]:
                    c=pixel(p,x,y);want=ref.getpixel((int(x*ref.width),int(y*ref.height)))
                    assert all(abs(a-b)<12 for a,b in zip(c,want)),(i,x,y,c,want)
                check('all corners and dimensions match independent Exif transpose '+str(i))
        click('dt-clear');photos('exact16.webp');count(1);data=generate(1)
        with fitz.open(stream=data,filetype='pdf') as pdf:
            w,h=xobject_size(pdf[0]);check('exact 16 MP input normalized to existing 5 MP/3000 px cap',w==h and w*h<=5_000_000 and max(w,h)<=3000 and w<4000)
        click('dt-clear');photos('lossless.webp');count(1)
        # Inject a decoder shape mismatch with the same pixel product. Test-only.
        page.evaluate("""()=>{window.savedBitmap=createImageBitmap;window.closedProbe=0;window.createImageBitmap=async()=>({width:320,height:40,close(){window.closedProbe++}})}""")
        click('dt-generate');status('圖片解碼後尺寸不符');check('postdecode shape mismatch blocks output and closes bitmap',not e('dt-output').is_visible() and page.evaluate('closedProbe')==1)
        page.evaluate('()=>{window.createImageBitmap=window.savedBitmap}')
        # Cancel a delayed decode; the old decode result must be closed and not published.
        page.evaluate("""()=>{window.closedProbe=0;window.createImageBitmap=async(...args)=>{
          const b=await window.savedBitmap(...args);const close=b.close.bind(b);
          b.close=()=>{window.closedProbe++;close()};
          return new Promise(resolve=>{window.releaseBitmap=()=>resolve(b)})}}""")
        click('dt-generate');page.wait_for_function('typeof window.releaseBitmap==="function"');click('dt-cancel')
        status('已取消');page.evaluate('()=>window.releaseBitmap()');page.wait_for_function('closedProbe===1')
        check('cancelled WebP decode releases late bitmap and suppresses stale output',not e('dt-output').is_visible())
        page.evaluate('()=>{window.createImageBitmap=window.savedBitmap;delete window.releaseBitmap}')
        # Test deadline path without waiting two minutes. Only this injected
        # decoder and timer are changed; the production timeout stays 120 s.
        page.evaluate("""()=>{window.closedProbe=0;window.savedTimeout=setTimeout;
          window.createImageBitmap=async(...args)=>{const b=await window.savedBitmap(...args);const close=b.close.bind(b);
            b.close=()=>{window.closedProbe++;close()};return new Promise(resolve=>{window.releaseBitmap=()=>resolve(b)})};
          window.setTimeout=(fn,ms,...args)=>window.savedTimeout(fn,ms===120000?80:ms,...args)}""")
        click('dt-generate');status('WebP 圖片解碼逾時');page.wait_for_function('typeof window.releaseBitmap==="function"')
        page.evaluate('()=>window.releaseBitmap()');page.wait_for_function('closedProbe===1')
        check('simulated deadline rejects output and releases late bitmap',not e('dt-output').is_visible())
        page.evaluate('()=>{window.createImageBitmap=window.savedBitmap;window.setTimeout=window.savedTimeout;delete window.releaseBitmap}')
        data=generate(1)
        with fitz.open(stream=data,filetype='pdf') as doc:check('valid conversion works after cancellation/deadline',len(doc)==1)
        click('dt-clear');page.set_viewport_size({'width':390,'height':844})
        photos('scan.webp');count(1);generate(1)
        box=e('dt-preview-canvas').bounding_box();area=e('dt-preview-area').bounding_box()
        check('mobile-width preview full page and no horizontal overflow',box and area and box['y']>=area['y'] and box['y']+box['height']<=area['y']+area['height']+1 and page.evaluate('document.documentElement.scrollWidth<=innerWidth'))
        click('dt-clear');check('clear removes source/output and preview',not e('dt-output').is_visible() and e('dt-source-list').locator('li').count()==0 and e('dt-preview-canvas').evaluate('c=>c.width===0'))
        page.locator('[data-dt-mode="stamp"]').click()
        if not WPE_BASELINE_LIMITATION:
            e('dt-pdf').set_input_files(str(t/'output.pdf'));expect(e('dt-source-list')).to_contain_text('8 頁')
        else:
            print('NOTE WPE watermark format validation without PDF load: baseline PDF File I/O limitation',flush=True)
        e('dt-mark-type').select_option('image');e('dt-mark-image').set_input_files(str(t/'scan.webp'))
        status('僅支援有效 PNG 或 JPEG');check('WebP still rejected by watermark input')
        if WPE_BASELINE_LIMITATION:
            print('SKIP WebP content-editor exclusion: existing PDF File I/O failure reproduced with fixed baseline and candidate',flush=True)
        else:
            click('home');click('editor-card');e('ed-file').set_input_files(str(t/'output.pdf'));expect(e('ed-status')).to_contain_text('第 1 / 8 頁',timeout=120000)
            e('ed-image-file').set_input_files(str(t/'scan.webp'));expect(e('ed-status')).to_contain_text('僅支援有效 PNG 或 JPEG')
            check('WebP still rejected by content editor')
        check('synthetic original file bytes unchanged',all(digest(p)==h for p,h in original.items()))
        check('no external requests, payloads, unexpected routes',not blocked and all(m=='GET' and not b and u==origin+urlsplit(u).path and urlsplit(u).path in allowed for m,u,b in req))
        check('no persistent browser storage or service worker control',page.evaluate("""async()=>localStorage.length===0&&sessionStorage.length===0&&(await indexedDB.databases()).length===0&&(await caches.keys()).length===0&&(await navigator.serviceWorker.getRegistrations()).length===0&&!navigator.serviceWorker.controller"""))
        check('no uncaught browser errors',not errors)
        ctx.close();browser.close()
    finally:stop_server(server)
assert passed==(44 if WPE_BASELINE_LIMITATION else 45), passed
print(f'WEBP_BROWSER {passed}/45 PASS'+('; 1 SKIP (baseline PDF File I/O limitation)' if WPE_BASELINE_LIMITATION else ''),flush=True)
