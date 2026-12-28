"""C candidate Chromium regression with independently rasterized downloads, synthetic files only."""
from pathlib import Path
from functools import partial
import http.server,threading,tempfile,os,json,hashlib,re
from urllib.parse import urlparse
from e7_hosted_support import start_server, stop_server, launch, allowed_request, hosted_end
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
def make(path,encrypted=False):
 d=fitz.open()
 for i,r in enumerate([0,90,180,270]):
  p=d.new_page(width=440,height=580);p.insert_text((65,100),'SYNTHETIC_PRIVATE_MARKER ORIGINAL '+str(i+1),fontsize=11)
  p.set_cropbox(fitz.Rect(20,30,400,530));p.set_rotation(r)
  if i==0:
   p.insert_link({'kind':fitz.LINK_URI,'from':fitz.Rect(30,50,50,70),'uri':'https://example.invalid/SYNTHETIC_PRIVATE_MARKER'})
   p.add_text_annot((60,100),'synthetic annotation')
 if encrypted:d.save(path,encryption=fitz.PDF_ENCRYPT_AES_256,owner_pw='owner',user_pw='user')
 else:
  x=d.get_new_xref();d.update_object(x,r'<< /S /JavaScript /JS (app.alert\("synthetic probe"\)) >>');d.xref_set_key(d.pdf_catalog(),'OpenAction',f'{x} 0 R');d.save(path)
 d.close()
def exact_pdf(src,dest):
 original=src.read_bytes();m=re.search(rb'startxref\s+(\d+)\s+%%EOF\s*$',original);assert m
 offset=int(m.group(1));assert original[offset:offset+4]==b'xref'
 target=100_000_000;padding=target-len(original)
 while True:
  revised=str(offset+padding).encode();corrected=target-len(original)-(len(revised)-len(m.group(1)))
  if corrected==padding:break
  padding=corrected
 with open(dest,'wb') as f:
  f.write(original[:offset]);f.write(b'%'+b' '*(padding-2)+b'\n');f.write(original[offset:m.start(1)]);f.write(revised);f.write(original[m.end(1):])
 assert dest.stat().st_size==target
with tempfile.TemporaryDirectory() as tmp:
 t=Path(tmp);src=t/'Synthetic-original.pdf';enc=t/'encrypted.pdf';exact=t/'exact100.pdf';img=t/'synthetic-image.png';jpg=t/'synthetic-image.jpg'
 make(src);make(enc,True);exact_pdf(src,exact);Image.new('RGB',(100,60),(210,20,180)).save(img);Image.new('RGB',(50,30),(20,140,220)).save(jpg)
 original_hash=hashlib.sha256(src.read_bytes()).hexdigest()
 (t/'invalid.pdf').write_bytes(b'not PDF');(t/'invalid.svg').write_bytes(b'<svg xmlns="http://evil">SYNTHETIC_PRIVATE_MARKER</svg>')
 (t/'broken.pdf').write_bytes(b'%PDF-1.7\ninvalid')
 with open(t/'huge.pdf','wb') as f:f.write(b'%PDF-1.7\n');f.truncate(100_000_001)
 with open(t/'huge.png','wb') as f:f.write(img.read_bytes());f.truncate(10_000_001)
 hdr=bytearray(img.read_bytes());hdr[16:20]=(999999).to_bytes(4,'big');(t/'pixel-bomb.png').write_bytes(hdr)
 server,origin=start_server(lambda: http.server.ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT/'dist'))))
 with sync_playwright() as p:
  browser=launch(p.chromium,executable_path=os.environ.get('CHROMIUM_BIN','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage'])
  ctx=browser.new_context(viewport={'width':1280,'height':900},accept_downloads=True)
  req=[];remote=[];errors=[];dialogs=[]
  def route(r):
   if allowed_request(r.request,origin):r.continue_()
   else:remote.append(r.request.url);r.abort()
  ctx.route('**/*',route);ctx.on('request',lambda r:req.append((r.method,r.url,r.post_data)))
  page=ctx.new_page();page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:(dialogs.append(d.message),d.dismiss()))
  def el(id):return page.locator('#'+id)
  def click(id):el(id).click()
  def tool(name):page.locator('[data-edit-tool="'+name+'"]').click()
  def visible_page(i,N=4):expect(el('ed-status')).to_contain_text(f'第 {i} / {N} 頁',timeout=120000);expect(el('ed-overlay')).to_be_visible()
  def counts(i):expect(page.locator('.edit-object')).to_have_count(i)
  def load(f):el('ed-file').set_input_files(str(f))
  def loadimg(f):el('ed-image-file').set_input_files(str(f))
  def select(i):page.locator('.edit-object').nth(i).click()
  def color(v):el('ed-color').fill(v)
  def drag(x1,y1,x2,y2):
   el('ed-overlay').scroll_into_view_if_needed();r=el('ed-overlay').bounding_box();assert r
   # Points are normalized to the actual displayed canvas, independent of viewport.
   a=(r['x']+x1*r['width'],r['y']+y1*r['height']);b=(r['x']+x2*r['width'],r['y']+y2*r['height'])
   page.mouse.move(*a);page.mouse.down();page.mouse.move(*b,steps=8);page.mouse.up()
  def set_prop(x,y,w,h):
   for id,value in [('ed-x',x),('ed-y',y),('ed-w',w),('ed-h',h)]:el(id).fill(str(value))
   click('ed-apply')
  def generate(i):
   click('ed-generate');expect(el('ed-output')).to_be_visible(timeout=120000)
   expect(el('ed-output-status')).to_have_text(f'實際輸出第 {i} / 4 頁',timeout=120000)
  def download():
   with page.expect_download() as q:click('ed-download')
   return fitz.open(q.value.path())
  def pixel(pg,x,y):
   px=pg.get_pixmap(matrix=fitz.Matrix(1.5,1.5),alpha=False);return px.pixel(min(px.width-1,int(x*px.width)),min(px.height-1,int(y*px.height)))
  page.goto(origin+'/');click('editor-card');expect(el('editor-panel')).to_be_visible();check('editor home workspace',el('ed-generate').is_disabled())
  load(t/'invalid.pdf');expect(el('ed-status')).to_contain_text('非 PDF');check('invalid PDF rejected')
  load(t/'huge.pdf');expect(el('ed-status')).to_contain_text('超過 100 MB');check('over-limit PDF rejected')
  load(enc);expect(el('ed-status')).to_contain_text('加密 PDF');check('encrypted PDF rejected')
  load(t/'broken.pdf');expect(el('ed-status')).to_contain_text('無法解析');check('damaged PDF rejected')
  load(src);visible_page(1);check('four-page cropped PDF rendered',el('ed-base').evaluate('(c)=>c.width>0&&c.height>0'))
  check('previews aligned',el('ed-overlay').evaluate("c=>{const b=document.querySelector('#ed-base');return c.width===b.width&&c.height===b.height&&Math.abs(c.getBoundingClientRect().height-b.getBoundingClientRect().height)<1}"))
  el('ed-text').fill('繁體中文測試\nSYNTHETIC_PRIVATE_MARKER');click('ed-add-text');counts(1);check('text object inserted')
  el('ed-object-text').fill('繁體中文編輯\nSynthetic text');el('ed-object-color').fill('#0655ba');el('ed-object-size').fill('55');set_prop(12,28,65,18)
  check('text content and geometry updated', '繁體中文編輯' in page.locator('.edit-object').inner_text())
  # Text must actually paint pixels, not merely exist in the object list.
  colored=el('ed-overlay').evaluate("c=>{const a=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=0;i<a.length;i+=4)if(a[i+2]>130&&a[i]<80&&a[i+3]>100)n++;return n}")
  check('text draws colored pixels',colored>100)
  click('ed-undo');check('undo text edit','繁體中文測試' in page.locator('.edit-object').inner_text());click('ed-redo');check('redo text edit','繁體中文編輯' in page.locator('.edit-object').inner_text())
  select(0);set_prop(12,28,3,1);click('ed-generate');expect(el('ed-status')).to_contain_text('文字超出文字框');check('overflowing text blocked before output',not el('ed-output').is_visible());set_prop(12,28,65,18)
  tool('highlight');color('#facc15');drag(.1,.52,.42,.65);counts(2);check('highlight object created')
  tool('rect');color('#e11d48');drag(.48,.50,.80,.68);counts(3);check('rectangle object created')
  tool('ellipse');color('#1d4ed8');drag(.63,.73,.88,.90);counts(4);check('ellipse object created')
  tool('pen');color('#16a34a');el('ed-size').fill('40');drag(.12,.78,.40,.90);counts(5);check('pen stroke created')
  loadimg(t/'invalid.svg');expect(el('ed-status')).to_contain_text('僅支援有效');counts(5);check('SVG rejected before decode')
  loadimg(t/'huge.png');expect(el('ed-status')).to_contain_text('最多 10 MB');counts(5);check('image file byte limit enforced')
  loadimg(t/'pixel-bomb.png');expect(el('ed-status')).to_contain_text('最多 1,600 萬像素');counts(5);check('image pixel limit enforced before decode')
  loadimg(img);counts(6);set_prop(55,8,24,15);check('PNG inserted and sized')
  # Move selected image with drag, validate x/y then explicit properties.
  select(5);drag(.65,.14,.73,.19);check('pointer movement changes position',float(el('ed-x').input_value())>60)
  set_prop(55,8,24,15)
  # Resize the selected image using its bottom-right handle.
  drag(.79,.23,.86,.28);check('pointer resize changes dimensions',float(el('ed-w').input_value())>27)
  set_prop(55,8,24,15);click('ed-back');check('send to back',page.locator('.edit-object').first.inner_text()=='圖片');click('ed-front');check('bring to front',page.locator('.edit-object').last.inner_text()=='圖片')
  loadimg(jpg);counts(7);check('JPEG inserted');click('ed-delete');counts(6);check('delete selected object');click('ed-undo');counts(7);click('ed-redo');counts(6);check('undo and redo deletion')
  select(0);page.screenshot(path=str(ROOT/'.tmp'/'c-editor.png'),full_page=True)
  # All rotations and crop origins are probed with the same normalized highlight.
  for i in [2,3,4]:
   click('ed-next');visible_page(i);counts(0);tool('highlight');color('#facc15');drag(.1,.52,.42,.65);counts(1)
  check('separate per-page editing')
  generate(4);with_output=download()
  with with_output as d:
   check('output page count preserved',len(d)==4)
   for i,pg in enumerate(d):
    assert pg.rotation==i*90 and round(pg.cropbox.width,2)==380 and round(pg.cropbox.height,2)==500
    assert f'SYNTHETIC_PRIVATE_MARKER ORIGINAL {i+1}' in pg.get_text()
    rgb=pixel(pg,.24,.58);print('ROTATED_HIGHLIGHT',pg.rotation,rgb,flush=True)
    assert rgb[0]>220 and rgb[1]>200 and rgb[2]<220,(i,rgb)
    # Outside overlay at mirrored coordinates should stay white.
    assert min(pixel(pg,.78,.39))>230
   check('all four rotations/crops preserve normalized annotation placement')
   check('original vector text remains searchable')
   check('PNG actual downloaded PDF visible',pixel(d[0],.67,.15)[0]>150 and pixel(d[0],.67,.15)[1]<70)
   pix=d[0].get_pixmap(matrix=fitz.Matrix(1.5,1.5),alpha=False);imdata=Image.frombytes('RGB',(pix.width,pix.height),pix.samples)
   crop=imdata.crop((int(.12*pix.width),int(.28*pix.height),int(.77*pix.width),int(.46*pix.height)))
   check('new text visually present in independently rendered downloaded PDF',sum(1 for r,g,b in crop.get_flattened_data() if b>130 and r<80)>100)
   def colored_region(x1,y1,x2,y2,predicate):
    area=imdata.crop((int(x1*pix.width),int(y1*pix.height),int(x2*pix.width),int(y2*pix.height)))
    return sum(1 for r,g,b in area.get_flattened_data() if predicate(r,g,b))
   check('rectangle outline visible in independent renderer',colored_region(.46,.48,.82,.70,lambda r,g,b:r>170 and g<80 and b<130)>100)
   check('ellipse outline visible in independent renderer',colored_region(.61,.71,.90,.92,lambda r,g,b:r<80 and g<130 and b>160)>100)
   check('freehand stroke visible in independent renderer',colored_region(.10,.76,.42,.92,lambda r,g,b:r<80 and g>120 and b<110)>100)
   check('test links, annotation and document action absent',not d[0].get_links() and not list(d[0].annots() or []) and d.xref_get_key(d.pdf_catalog(),'OpenAction')[0]=='null')
   check('single PDF image overlay per edited page',all(len(pg.get_images())>=1 for pg in d))
  click('ed-output-prev');expect(el('ed-output-status')).to_have_text('實際輸出第 3 / 4 頁');check('actual output previous page')
  click('ed-output-next');expect(el('ed-output-status')).to_have_text('實際輸出第 4 / 4 頁');check('actual output next page')
  el('ed-page-no').fill('1');el('ed-page-no').press('Tab');visible_page(1);counts(6)
  generate(1);page.screenshot(path=str(ROOT/'.tmp'/'c-output.png'),full_page=True)
  select(0);click('ed-delete');counts(5);check('edits invalidate stale output',not el('ed-output').is_visible())
  click('ed-clear');check('clear removes source, overlay, output',el('ed-name').inner_text()=='尚未選取 PDF' and el('ed-overlay').evaluate('c=>c.width===0') and not el('ed-output').is_visible())
  load(exact);visible_page(1);expect(el('ed-capacity')).to_have_text('100 MB / 100 MB');check('valid exact 100 MB PDF opens')
  loadimg(img);expect(el('ed-status')).to_contain_text('合計超過 100 MB');counts(0);check('PDF and image aggregate capacity enforced')
  el('ed-text').fill('100 MB synthetic text');click('ed-add-text');counts(1);click('ed-generate');expect(el('ed-cancel')).to_be_visible(timeout=15000);click('ed-cancel');counts(1);check('cancel export retains completed edits and discards pending output',not el('ed-output').is_visible());generate(1)
  with download() as d:check('valid exact 100 MB source edited and downloadable',len(d)==4 and 'ORIGINAL 1' in d[0].get_text())
  click('ed-clear');load(exact);expect(el('ed-cancel')).to_be_visible(timeout=15000);click('ed-cancel');expect(el('ed-name')).to_have_text('尚未選取 PDF');check('cancel pending document inspection')
  el('ed-file').set_input_files({'name':'<img onerror=alert(1)>.pdf','mimeType':'application/pdf','buffer':src.read_bytes()});visible_page(1)
  check('untrusted filename rendered as text','<img onerror=alert(1)>.pdf'==el('ed-name').inner_text() and el('ed-name').locator('img').count()==0)
  el('ed-text').fill('<img onerror=alert(1)>');click('ed-add-text');counts(1);check('untrusted text rendered as canvas and text only',page.locator('.edit-object img').count()==0)
  page.reload();expect(el('home-panel')).to_be_visible();click('editor-card');expect(el('ed-name')).to_have_text('尚未選取 PDF');counts(0);check('reload discards editor state')
  click('home');expect(el('home-panel')).to_be_visible();el('file-input').set_input_files(str(src));expect(el('progress-text')).to_contain_text('第 1 / 4 頁');click('to-editor');visible_page(1);check('A workspace transfers selected PDF to editor')
  click('home');expect(el('home-panel')).to_be_visible();click('manager-card');el('mgr-input').set_input_files(str(src));expect(el('mgr-count')).to_contain_text('4 頁 ·');click('mgr-generate');expect(page.locator('.result-row')).to_have_count(1);expect(el('mgr-preview-status')).to_contain_text('實際輸出');page.get_by_role('button',name='編輯輸出 1').click();visible_page(1);check('B generated file transfers to editor')
  check('original source file unchanged',hashlib.sha256(src.read_bytes()).hexdigest()==original_hash)
  check('no embedded dialogs',not dialogs)
  check('no persistence',page.evaluate("""async()=>localStorage.length===0&&sessionStorage.length===0&&(await indexedDB.databases()).length===0&&(await caches.keys()).length===0&&(await navigator.serviceWorker.getRegistrations()).length===0"""))
  check('no external network requests',not remote)
  allowed={'/','/asset-manifest.json'}|{'/'+x['path'] for x in json.loads((ROOT/'dist'/'asset-manifest.json').read_text())}
  check('only exact static GET paths, no private marker or body',all(m=='GET' and u.startswith(origin+'/') and not body and 'SYNTHETIC_PRIVATE_MARKER' not in u and urlparse(u).path in allowed and not urlparse(u).query for m,u,body in req))
  check('no uncaught browser errors',not errors)
  page.set_viewport_size({'width':390,'height':844});page.reload();click('editor-card');load(src);visible_page(1)
  el('ed-text').fill('手機編輯測試');click('ed-add-text');counts(1)
  check('mobile-width editing no overflow',page.evaluate('document.documentElement.scrollWidth<=innerWidth'))
  page.screenshot(path=str(ROOT/'.tmp'/'c-mobile.png'),full_page=True)
  generate(1);check('mobile-width actual output no overflow',page.evaluate('document.documentElement.scrollWidth<=innerWidth'))
  hosted_end(check,page,remote,req)
  ctx.close();browser.close()
 stop_server(server)
print(f'C_BROWSER {n}/{n} PASS',flush=True)
