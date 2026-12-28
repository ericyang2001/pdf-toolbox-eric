"""D local browser acceptance with independent Pillow, PyMuPDF and ZIP parser (synthetic documents)."""
from pathlib import Path
from functools import partial
import http.server,threading,tempfile,os,json,hashlib,re,zipfile,sys
from urllib.parse import urlparse
from e7_hosted_support import start_server, stop_server, launch, allowed_request, hosted_end
from io import BytesIO
import fitz
from PIL import Image
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[1]
n=0
def check(label,condition=True):
 global n
 assert condition,label
 n+=1;print('PASS',label,flush=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
class TestServer(http.server.ThreadingHTTPServer):
 def handle_error(self,request,client_address):
  # Browser cancels in-flight GETs intentionally; suppress only normal socket-disconnect noise.
  if isinstance(sys.exc_info()[1],(BrokenPipeError,ConnectionResetError)):return
  super().handle_error(request,client_address)
def make(path,encrypted=False):
 d=fitz.open()
 for i,r in enumerate([0,90,180,270]):
  p=d.new_page(width=440,height=580);p.insert_text((62,95),f'SYNTHETIC_PRIVATE_MARKER ORIGINAL {i+1}',fontsize=10)
  p.draw_rect(fitz.Rect(100,140,180,210),fill=(.85,.15,.15),color=(.85,.15,.15));p.set_cropbox(fitz.Rect(20,30,400,530));p.set_rotation(r)
  if i==0:p.add_text_annot((90,110),'synthetic annotation')
 if encrypted:d.save(path,encryption=fitz.PDF_ENCRYPT_AES_256,owner_pw='owner',user_pw='user')
 else:
  x=d.get_new_xref();d.update_object(x,r'<< /S /JavaScript /JS (app.alert\("synthetic probe"\)) >>');d.xref_set_key(d.pdf_catalog(),'OpenAction',f'{x} 0 R');d.save(path)
 d.close()
def exact_pdf(src,dest):
 original=src.read_bytes();m=re.search(rb'startxref\s+(\d+)\s+%%EOF\s*$',original);assert m
 offset=int(m.group(1));assert original[offset:offset+4]==b'xref'
 padding=100_000_000-len(original)
 while True:
  revised=str(offset+padding).encode();corrected=100_000_000-len(original)-(len(revised)-len(m.group(1)))
  if corrected==padding:break
  padding=corrected
 with open(dest,'wb') as f:f.write(original[:offset]);f.write(b'%'+b' '*(padding-2)+b'\n');f.write(original[offset:m.start(1)]);f.write(revised);f.write(original[m.end(1):])
 assert dest.stat().st_size==100_000_000
def colored(pg,x1,y1,x2,y2,predicate):
 pix=pg.get_pixmap(matrix=fitz.Matrix(1.5,1.5),alpha=False,annots=False)
 im=Image.frombytes('RGB',(pix.width,pix.height),pix.samples)
 crop=im.crop((int(x1*pix.width),int(y1*pix.height),int(x2*pix.width),int(y2*pix.height)))
 return sum(1 for c in crop.get_flattened_data() if predicate(*c))
def pixel(pg,x,y):
 pix=pg.get_pixmap(alpha=False,annots=False);return pix.pixel(int(x*pix.width),int(y*pix.height))
with tempfile.TemporaryDirectory() as tmp:
 t=Path(tmp);src=t/'synthetic.pdf';enc=t/'encrypted.pdf';exact=t/'exact100.pdf';noise=t/'noise.pdf'
 make(src);make(enc,True);exact_pdf(src,exact)
 red=t/'red.png';blue=t/'blue.jpg';mark=t/'mark.png'
 Image.new('RGB',(160,80),(215,25,25)).save(red);Image.new('RGB',(80,160),(20,45,220)).save(blue,quality=95);Image.new('RGB',(100,60),(220,20,180)).save(mark)
 d=fitz.open()
 for i in range(2):
  pg=d.new_page(width=600,height=800)
  buf=BytesIO();Image.effect_noise((2000,2600),90).convert('RGB').save(buf,format='PNG');pg.insert_image(pg.rect,stream=buf.getvalue())
  pg.insert_text((30,40),'SYNTHETIC_PRIVATE_MARKER SEARCHABLE TEXT',fontsize=14,color=(0,0,0))
 d.save(noise);d.close()
 hashes={p:hashlib.sha256(p.read_bytes()).hexdigest() for p in [src,red,blue,mark,noise]}
 (t/'invalid.pdf').write_bytes(b'not PDF');(t/'broken.pdf').write_bytes(b'%PDF-1.7\ninvalid');(t/'bad.svg').write_bytes(b'<svg xmlns="http://evil">SYNTHETIC_PRIVATE_MARKER</svg>')
 for name,size in [('oversize.pdf',100_000_001),('big.png',10_000_001),('sixA.png',60_000_000),('sixB.png',60_000_000)]:
  with open(t/name,'wb') as f:f.write(b'%PDF-1.7\n' if name.endswith('.pdf') else red.read_bytes());f.truncate(size)
 hdr=bytearray(red.read_bytes());hdr[16:20]=(999999).to_bytes(4,'big');(t/'bomb.png').write_bytes(hdr)
 server,origin=start_server(lambda: TestServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT/'dist'))))
 with sync_playwright() as p:
  browser=launch(p.chromium,executable_path=os.environ.get('CHROMIUM_BIN','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage'])
  ctx=browser.new_context(viewport={'width':1280,'height':900},accept_downloads=True);req=[];remote=[];errors=[];dialogs=[]
  def route(r):
   if allowed_request(r.request,origin):r.continue_()
   else:remote.append(r.request.url);r.abort()
  ctx.route('**/*',route);ctx.on('request',lambda r:req.append((r.method,r.url,r.post_data)))
  page=ctx.new_page();page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:(dialogs.append(d.message),d.dismiss()))
  def el(id):return page.locator('#'+id)
  def click(id):el(id).click()
  def mode(name):page.locator('[data-dt-mode="'+name+'"]').click()
  def load(f):el('dt-pdf').set_input_files(str(f))
  def photos(*files):el('dt-images').set_input_files([str(f) for f in files])
  def loaded(count=4):expect(el('dt-source-list')).to_contain_text(str(count)+' 頁',timeout=120000);expect(el('dt-generate')).to_be_enabled()
  def generate(count,preview_text):
   click('dt-generate');expect(page.locator('.dt-result-row')).to_have_count(count,timeout=120000);expect(el('dt-preview-status')).to_contain_text(preview_text,timeout=120000)
  def get_download(button):
   with page.expect_download() as q:button.click()
   return Path(q.value.path()).read_bytes()
  def result(i=1):return get_download(page.get_by_role('button',name='工具下載輸出 '+str(i),exact=True))
  def openpdf(i=1):return fitz.open(stream=result(i),filetype='pdf')
  def select(id,value):el(id).select_option(value)
  def fill(id,value):el(id).fill(str(value));el(id).press('Tab')
  def go_home():click('home');expect(el('home-panel')).to_be_visible()
  page.goto(origin+'/');click('convert-card');expect(el('doc-tools-panel')).to_be_visible();check('PDF conversion workspace',el('dt-generate').is_disabled())
  load(t/'invalid.pdf');expect(el('dt-status')).to_contain_text('非 PDF');check('bad PDF rejected')
  load(t/'broken.pdf');expect(el('dt-status')).to_contain_text('無法解析');check('damaged PDF rejected')
  load(enc);expect(el('dt-status')).to_contain_text('加密 PDF');check('encrypted PDF rejected')
  load(t/'oversize.pdf');expect(el('dt-status')).to_contain_text('超過 100 MB');check('PDF over 100 MB refused')
  load(src);loaded();fill('dt-image-range','1-3,3');click('dt-generate');expect(el('dt-status')).to_contain_text('不得重疊');check('overlapping page ranges rejected')
  fill('dt-image-range','5');click('dt-generate');expect(el('dt-status')).to_contain_text('超出');check('out-of-range pages rejected')
  fill('dt-image-range','4,1-2');generate(3,'實際輸出圖片');imgs=[result(i) for i in [1,2,3]]
  with fitz.open(src) as d:
   for i,num in enumerate([0,1,3]):
    im=Image.open(BytesIO(imgs[i])).convert('RGB');pg=d[num];assert im.format is None or im.format=='PNG';assert abs((im.width/im.height)/(pg.rect.width/pg.rect.height)-1)<.01
    # The colored rectangle follows rotated page geometry (compare sample location to independent raster).
    ref=pg.get_pixmap(matrix=fitz.Matrix(1,1),annots=False);ri=Image.frombytes('RGB',(ref.width,ref.height),ref.samples)
    points=[(x,y) for y in range(0,ref.height,4) for x in range(0,ref.width,4) if (lambda c:c[0]>160 and c[1]<100 and c[2]<100)(ri.getpixel((x,y)))]
    assert points;cx=sum(x for x,y in points)/len(points)/ref.width;cy=sum(y for x,y in points)/len(points)/ref.height
    c=im.getpixel((int(cx*im.width),int(cy*im.height)));assert c[0]>160 and c[1]<100 and c[2]<100,(num,c)
  check('actual PNG pages verify page range, order, rotated geometry and content')
  check('PNG output actual format',all(Image.open(BytesIO(b)).format=='PNG' for b in imgs))
  page.get_by_role('button',name='工具預覽輸出 2',exact=True).click();expect(el('dt-preview-status')).to_contain_text('實際輸出圖片');check('actual image preview selected')
  click('dt-zip');expect(el('dt-zip-download')).to_be_visible(timeout=30000)
  zipped=get_download(el('dt-zip-download'))
  with zipfile.ZipFile(BytesIO(zipped)) as z:
   assert z.testzip() is None
   assert z.namelist()==['PDF-Tool-Box-page-0001.png','PDF-Tool-Box-page-0002.png','PDF-Tool-Box-page-0004.png']
   assert all(z.read(name)==b for name,b in zip(z.namelist(),imgs))
  check('ZIP independently verifies exact PNG filenames, CRC and bytes')
  page.screenshot(path=str(ROOT/'.tmp'/'d-convert.png'),full_page=True)
  select('dt-image-format','jpeg');check('settings invalidate old images and ZIP',not el('dt-output').is_visible() and not el('dt-zip-download').is_visible())
  fill('dt-image-range','2');select('dt-image-quality','low');generate(1,'實際輸出圖片')
  im=Image.open(BytesIO(result()));check('actual low-resolution JPEG format and size',im.format=='JPEG' and max(im.size)<=1200)
  mode('images-pdf');expect(el('dt-source-list').locator('li')).to_have_count(0);check('mode switch clears source/results')
  photos(red,t/'bad.svg');expect(el('dt-status')).to_contain_text('僅支援有效');expect(el('dt-source-list').locator('li')).to_have_count(0);check('invalid image batch atomic')
  photos(t/'big.png');expect(el('dt-status')).to_contain_text('單張圖片最多 10 MB');check('image byte cap')
  photos(t/'sixA.png',t/'sixB.png');expect(el('dt-status')).to_contain_text('合計超過 100 MB');check('aggregate input cap')
  photos(t/'bomb.png');expect(el('dt-status')).to_contain_text('1,600 萬像素');check('image bomb header rejected predecode')
  photos(red,blue);expect(el('dt-source-list').locator('li')).to_have_count(2);page.get_by_role('button',name='第 2 張往前').click()
  generate(1,'實際輸出第 1 / 2 頁')
  with openpdf() as d:
   assert len(d)==2 and all(abs(p.rect.width-595.28)<.1 or abs(p.rect.width-841.89)<.1 for p in d)
   assert d[0].rect.height>d[0].rect.width and d[1].rect.width>d[1].rect.height
   assert pixel(d[0],.5,.5)[2]>160 and pixel(d[1],.5,.5)[0]>160
  check('images PDF actual order, A4 auto orientation and image content')
  select('dt-paper','ratio');generate(1,'實際輸出第 1 / 2 頁')
  with openpdf() as d:check('original-aspect PDF layout',abs(d[0].rect.width/d[0].rect.height-.5)<.01 and abs(d[1].rect.width/d[1].rect.height-2)<.01)
  mode('compress');load(src);loaded();generate(1,'實際輸出第 1 / 4 頁')
  with openpdf() as d:
   assert all(f'ORIGINAL {i+1}' in pg.get_text() and pg.rotation==90*i for i,pg in enumerate(d))
   assert not list(d[0].annots() or []) and d.xref_get_key(d.pdf_catalog(),'OpenAction')[0]=='null'
  check('structure optimize preserves text, rotations and omits synthetic active content')
  summary=el('dt-summary').inner_text();optimized=result();print('OPTIMIZED_SIZE',src.stat().st_size,len(optimized),flush=True);check('actual before/after capacity displayed','→' in summary and ('減少' if len(optimized)<src.stat().st_size else '增加' if len(optimized)>src.stat().st_size else '相同') in summary)
  select('dt-compress-mode','raster');click('dt-generate');expect(el('dt-status')).to_contain_text('請先確認');check('lossy raster mode requires explicit acknowledgment')
  load(noise);loaded(2);el('dt-raster-ack').check();select('dt-quality-compress','low');generate(1,'實際輸出第 1 / 2 頁')
  raster=result();print('RASTER_SIZE',noise.stat().st_size,len(raster),flush=True);check('actual raster compression smaller on image-heavy fixture',len(raster)<noise.stat().st_size)
  with fitz.open(stream=raster,filetype='pdf') as d:
   assert all(not pg.get_text().strip() and len(pg.get_images())>=1 for pg in d)
   assert len(d)==2 and all(pg.rect.width==600 and pg.rect.height==800 for pg in d)
  check('raster compression loses searchable text intentionally and preserves displayed dimensions')
  page.screenshot(path=str(ROOT/'.tmp'/'d-compress.png'),full_page=True)
  mode('stamp');load(src);loaded();fill('dt-mark-text','繁體中文測試');select('dt-mark-position','center');fill('dt-opacity',60);fill('dt-number-start',7);select('dt-number-style','zh');select('dt-number-position','left');fill('dt-stamp-range','1,3-4');generate(1,'實際輸出第 1 / 4 頁')
  with openpdf() as d:
   green=lambda r,g,b:g>r+20 and g>b+5
   dark=lambda r,g,b:max(r,g,b)<150
   for i,p in enumerate(d):
    assert p.rotation==i*90 and round(p.cropbox.width)==380 and round(p.cropbox.height)==500
    assert f'ORIGINAL {i+1}' in p.get_text()
    g=colored(p,.1,.35,.9,.65,green);dark_count=colored(p,.03,.87,.38,.99,dark)
    print('STAMP_PAGE',i+1,g,dark_count,flush=True)
    if i==1:assert g==0 and dark_count==0
    else:assert g>100 and dark_count>15
  check('actual text watermark and page number on selected rotated/cropped pages only')
  check('watermark preserves original searchable text and rotation')
  page.screenshot(path=str(ROOT/'.tmp'/'d-stamp.png'),full_page=True)
  select('dt-mark-type','image');el('dt-mark-image').set_input_files(str(mark));expect(el('dt-mark-name')).to_contain_text('mark.png')
  el('dt-number').uncheck();fill('dt-stamp-range','2');generate(1,'實際輸出第 1 / 4 頁')
  with openpdf() as d:
   c=pixel(d[1],.5,.5);check('image watermark visible on actual rotated output',c[0]>200 and c[1]<150 and c[2]>150)
   check('untargeted page does not receive watermark',min(pixel(d[0],.5,.5))>220)
  click('dt-preview-next');expect(el('dt-preview-status')).to_have_text('實際輸出第 2 / 4 頁');check('actual PDF preview page navigation');b=el('dt-preview-canvas').bounding_box();area=el('dt-preview-area').bounding_box();check('entire D output page fits preview viewport',b['height']<=page.viewport_size['height']*.73 and b['y']>=area['y'] and b['y']+b['height']<=area['y']+area['height']+1)
  # Page number only.
  el('dt-mark').uncheck();el('dt-number').check();fill('dt-stamp-range','4');select('dt-number-style','total');generate(1,'實際輸出第 1 / 4 頁')
  with openpdf() as d:check('page-number-only output',colored(d[3],.03,.87,.38,.99,lambda r,g,b:max(r,g,b)<150)>10)
  click('dt-clear');check('clear removes file, mark, image results and preview',el('dt-source-list').locator('li').count()==0 and not el('dt-output').is_visible() and el('dt-preview-canvas').evaluate('c=>c.width===0'))
  load(exact);loaded();expect(el('dt-capacity')).to_have_text('100 MB / 100 MB');check('valid exact 100 MB input opens')
  el('dt-mark').check();select('dt-mark-type','image');el('dt-mark-image').set_input_files(str(mark));expect(el('dt-status')).to_contain_text('合計超過 100 MB');check('PDF plus watermark image aggregate enforced')
  mode('compress');load(exact);loaded();select('dt-compress-mode','optimize');click('dt-generate');expect(el('dt-cancel')).to_be_visible(timeout=15000);click('dt-cancel');check('cancel output discards incomplete result',not el('dt-output').is_visible())
  generate(1,'實際輸出第 1 / 4 頁')
  with openpdf() as d:check('valid exact 100 MB PDF processed and output verified',len(d)==4 and 'ORIGINAL 1' in d[0].get_text())
  click('dt-clear');load(exact);expect(el('dt-cancel')).to_be_visible(timeout=15000);click('dt-cancel');check('cancel PDF inspection discards pending input',el('dt-source-list').locator('li').count()==0)
  el('dt-pdf').set_input_files({'name':'<img onerror=alert(1)>.pdf','mimeType':'application/pdf','buffer':src.read_bytes()});loaded();check('untrusted filename only rendered as text','<img onerror=alert(1)>.pdf' in el('dt-source-list').inner_text() and el('dt-source-list').locator('img').count()==0)
  page.reload();expect(el('home-panel')).to_be_visible();click('convert-card');check('reload discards D work',el('dt-source-list').locator('li').count()==0)
  go_home();click('manager-card');el('mgr-input').set_input_files(str(src));expect(el('mgr-count')).to_contain_text('4 頁 ·')
  page.locator('input[name=mgr-mode][value=split]').check();el('mgr-split').fill('1-2,3-4');click('mgr-generate');expect(page.locator('.result-row')).to_have_count(2,timeout=30000);expect(el('mgr-preview-status')).to_contain_text('實際輸出')
  click('mgr-zip');expect(el('mgr-zip-download')).to_be_visible(timeout=30000);bz=get_download(el('mgr-zip-download'))
  with zipfile.ZipFile(BytesIO(bz)) as z:
   assert z.testzip() is None and z.namelist()==['PDF-Tool-Box-01.pdf','PDF-Tool-Box-02.pdf']
   for i,name in enumerate(z.namelist()):
    with fitz.open(stream=z.read(name),filetype='pdf') as d:assert len(d)==2 and f'ORIGINAL {i*2+1}' in d[0].get_text()
  check('B split PDF ZIP contents independently verified')
  el('mgr-split').fill('1,2');check('B ZIP invalidated by changing split options',not el('mgr-zip-download').is_visible())
  check('all source hashes unchanged',all(hashlib.sha256(f.read_bytes()).hexdigest()==h for f,h in hashes.items()))
  check('no PDF embedded dialog execution',not dialogs)
  check('no persistence',page.evaluate("""async()=>localStorage.length===0&&sessionStorage.length===0&&(await indexedDB.databases()).length===0&&(await caches.keys()).length===0&&(await navigator.serviceWorker.getRegistrations()).length===0"""))
  check('no external network requests',not remote)
  allowed={'/','/asset-manifest.json'}|{'/'+x['path'] for x in json.loads((ROOT/'dist'/'asset-manifest.json').read_text())}
  check('only exact static GET paths; no private marker or body',all(m=='GET' and u.startswith(origin+'/') and not body and 'SYNTHETIC_PRIVATE_MARKER' not in u and urlparse(u).path in allowed and not urlparse(u).query for m,u,body in req))
  check('no uncaught browser errors',not errors)
  page.set_viewport_size({'width':390,'height':844});page.reload();click('convert-card');mode('images-pdf');photos(red,blue);expect(el('dt-source-list').locator('li')).to_have_count(2)
  check('mobile-width tools no horizontal overflow',page.evaluate('document.documentElement.scrollWidth<=innerWidth'));generate(1,'實際輸出第 1 / 2 頁');check('mobile-width output no overflow',page.evaluate('document.documentElement.scrollWidth<=innerWidth'));page.screenshot(path=str(ROOT/'.tmp'/'d-mobile.png'),full_page=True)
  hosted_end(check,page,remote,req)
  ctx.close();browser.close()
 stop_server(server)
print(f'D_BROWSER {n}/{n} PASS',flush=True)
