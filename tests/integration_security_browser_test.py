"""E local-only synthetic integration; no live hosting or user data."""
from pathlib import Path
from io import BytesIO
import http.server,threading,tempfile,os,json,hashlib,re,zipfile,sys,time
from urllib.parse import urlparse
import fitz
from PIL import Image
from playwright.sync_api import sync_playwright,expect
from e7_hosted_support import HOSTED, ORIGIN, launch, allowed_request, hosted_end
ROOT=Path(__file__).resolve().parents[1];DIST=ROOT/'dist';n=0
def check(label,condition=True):
 global n
 assert condition,label
 n+=1;print('PASS',label,flush=True)
headers=[tuple(line.strip().split(': ',1)) for line in (ROOT/'config/isolated-pages.headers').read_text().splitlines()[1:] if line.strip()]
manifest=json.loads((DIST/'asset-manifest.json').read_text());assets={a['path']:a for a in manifest}
check('manifest exact file list, byte counts and SHA256',set(assets)|{'asset-manifest.json'}=={str(p.relative_to(DIST)) for p in DIST.rglob('*') if p.is_file()} and all(hashlib.sha256((DIST/a['path']).read_bytes()).hexdigest()==a['sha256'] and (DIST/a['path']).stat().st_size==a['bytes'] for a in manifest))
class S(http.server.ThreadingHTTPServer):
 def handle_error(self,*args):
  if not isinstance(sys.exc_info()[1],(BrokenPipeError,ConnectionResetError)):super().handle_error(*args)
class H(http.server.SimpleHTTPRequestHandler):
 def __init__(self,*args,**kw):super().__init__(*args,directory=str(DIST),**kw)
 def log_message(self,*args):pass
 def end_headers(self):
  if self.server.profile and not self.path.startswith('/__probe/'):
   for k,v in headers:self.send_header(k,v)
  super().end_headers()
 def do_GET(self):
  path=urlparse(self.path).path
  if path.startswith('/__probe/') or path=='/worker-probe.js':
   body={'/__probe/parent':'<!doctype html><title>Local probe</title>','/__probe/sw.js':'self.addEventListener("activate",e=>e.waitUntil(self.clients.claim()));','/__probe/ping':'ok','/worker-probe.js':'self.onmessage=async e=>{try{await fetch(e.data);self.postMessage("allowed")}catch{self.postMessage("blocked")}}'}.get(path)
   if body is None:self.send_error(404);return
   self.send_response(200);self.send_header('Content-Type','application/javascript' if path.endswith('.js') else 'text/html')
   if path.endswith('/sw.js'):self.send_header('Service-Worker-Allowed','/')
   self.end_headers();self.wfile.write(body.encode());return
  if path.startswith('/pdf-toolbox-eric/'):self.path=path[len('/pdf-toolbox-eric'):]
  super().do_GET()
def serve(profile):
 s=S(('127.0.0.1',0),H);s.profile=profile;threading.Thread(target=s.serve_forever,daemon=True).start();return s,f'http://127.0.0.1:{s.server_port}'
def make(path,tag,count=1):
 d=fitz.open()
 for i in range(count):
  p=d.new_page(width=300,height=400);p.insert_text((30,55),f'SYNTHETIC_PRIVATE_MARKER {tag} {i+1}',fontsize=9);p.draw_rect(fitz.Rect(50,80,150,170),color=(1,0,0),fill=(1,0,0))
 d.save(path);d.close()
def pad(src,dest,target):
 data=src.read_bytes();m=re.search(rb'startxref\s+(\d+)\s+%%EOF\s*$',data);assert m
 off=int(m.group(1));assert data[off:off+4]==b'xref'
 length=target-len(data)
 while True:
  revised=str(off+length).encode();corrected=target-len(data)-(len(revised)-len(m.group(1)))
  if corrected==length:break
  length=corrected
 with dest.open('wb') as f:
  f.write(data[:off]);f.write(b'%'+b' '*(length-2)+b'\n');f.write(data[off:m.start(1)]);f.write(revised);f.write(data[m.end(1):])
 assert dest.stat().st_size==target
def ready(p):expect(p.locator('#home-panel')).to_be_visible(timeout=30000)
def wait_pred(p,expr,ms=30000):
 until=time.monotonic()+ms/1000
 while time.monotonic()<until:
  if p.evaluate(expr):return
  p.wait_for_timeout(100)
 raise AssertionError("timed out: "+expr)
def state(p):
 return p.evaluate("""async()=>({local:localStorage.length,session:sessionStorage.length,db:(await indexedDB.databases()).length,cache:(await caches.keys()).length,sw:(await navigator.serviceWorker.getRegistrations()).length})""")
with tempfile.TemporaryDirectory() as tmp:
 t=Path(tmp);a=t/'local-private-A.pdf';b=t/'local-private-B.pdf';big_a=t/'50A.pdf';big_b=t/'50B.pdf';many=t/'1001.pdf';large=t/'oversized-image.pdf'
 make(a,'A');make(b,'B');pad(a,big_a,50_000_000);pad(b,big_b,50_000_000);make(many,'MANY',1001)
 d=fitz.open();pg=d.new_page(width=300,height=400);buf=BytesIO();Image.new('RGB',(4100,4100),(230,20,20)).save(buf,format='PNG');pg.insert_image(pg.rect,stream=buf.getvalue());d.save(large,deflate=True);d.close()
 hashes={p:hashlib.sha256(p.read_bytes()).hexdigest() for p in [a,b,big_a,big_b,many,large]}
 if HOSTED:
  secure,origin,neutral,other=None,ORIGIN,None,None
 else:
  secure,origin=serve(True);neutral,other=serve(False)
 with sync_playwright() as pw:
  browser=launch(pw.chromium,executable_path=os.environ.get('CHROMIUM_BIN','/tmp/chromium'),args=['--no-sandbox','--disable-dev-shm-usage'])
  print('BROWSER',browser.version,flush=True)
  ctx=browser.new_context(accept_downloads=True,viewport={'width':1280,'height':900});requests=[];unexpected=[];errors=[];dialogs=[]
  allowed={'','asset-manifest.json'}|set(assets)
  def route(r):
   u=urlparse(r.request.url)
   if allowed_request(r.request,origin) and u.path.lstrip('/') in allowed and not u.query and r.request.method=='GET':r.continue_()
   else:unexpected.append((r.request.method,r.request.url));r.abort()
  ctx.route('**/*',route);ctx.on('request',lambda r:requests.append((r.method,r.url,r.post_data)))
  p=ctx.new_page();p.on('pageerror',lambda e:errors.append(str(e)));p.on('dialog',lambda d:(dialogs.append(d.message),d.dismiss()))
  def el(id):return p.locator('#'+id)
  def click(id):el(id).click()
  def home():click('home');ready(p)
  def download(button,path):
   with p.expect_download() as q:button.click()
   q.value.save_as(path)
  response=p.goto(origin+'/');ready(p)
  check(('hosted' if HOSTED else 'local')+' HTML HTTP headers all match candidate',all(response.headers.get(k.lower())==v for k,v in headers))
  r=ctx.request.get(origin+'/vendor/pdfjs/pdf.worker.min.mjs')
  check(('hosted' if HOSTED else 'local')+' PDF worker response has CSP and nosniff',r.headers.get('content-security-policy')==dict(headers)['Content-Security-Policy'] and r.headers.get('x-content-type-options')=='nosniff')
  el('file-input').set_input_files(str(a));expect(el('progress-text')).to_contain_text('第 1 / 1 頁',timeout=30000)
  click('to-manager');expect(el('mgr-count')).to_contain_text('1 頁 ·',timeout=30000);el('mgr-input').set_input_files(str(b));expect(el('mgr-count')).to_contain_text('2 頁 ·',timeout=30000)
  click('mgr-generate');expect(el('mgr-preview-status')).to_have_text('實際輸出第 1 / 2 頁',timeout=30000)
  merged=t/'merged.pdf';download(p.get_by_role('button',name='下載輸出 1',exact=True),merged)
  with fitz.open(merged) as d:check('A to B transfer and merge retains both sources in order',len(d)==2 and 'A 1' in d[0].get_text() and 'B 1' in d[1].get_text())
  p.get_by_role('button',name='編輯輸出 1',exact=True).click();expect(el('editor-panel')).to_be_visible();wait_pred(p,"()=>document.getElementById('ed-base').width>0")
  check('B to C transfer clears preceding workspace',el('manager-panel').is_hidden() and el('work-panel').is_hidden() and el('mgr-results').locator('*').count()==0)
  el('ed-text').fill('Integration test');click('ed-add-text');expect(p.locator('.edit-object')).to_have_count(1)
  click('ed-generate');expect(el('ed-output-status')).to_contain_text('實際輸出第 1 / 2 頁',timeout=30000)
  edited=t/'edited.pdf';download(el('ed-download'),edited)
  with fitz.open(edited) as d:check('C output underlying text and transparent overlay',len(d)==2 and 'A 1' in d[0].get_text() and bool(d[0].get_images()))
  home();click('convert-card');el('dt-pdf').set_input_files(str(edited));expect(el('dt-source-list')).to_contain_text('2 頁',timeout=30000)
  click('dt-generate');expect(p.locator('.dt-result-row')).to_have_count(2,timeout=30000)
  click('dt-zip');expect(el('dt-zip-download')).to_be_visible(timeout=30000);bundle=t/'output.zip';download(el('dt-zip-download'),bundle)
  with zipfile.ZipFile(bundle) as z:check('C to D conversion and local ZIP independently verified',len(z.namelist())==2 and all(Image.open(BytesIO(z.read(name))).width>0 for name in z.namelist()) and z.testzip() is None)
  home();check('outputs and previews emptied on home',el('dt-results').locator('*').count()==0 and el('ed-output').is_hidden() and el('canvas').evaluate('c=>c.width===0'))
  click('manager-card');start=time.monotonic();el('mgr-input').set_input_files([str(big_a),str(big_b)]);expect(el('mgr-count')).to_contain_text('2 頁 ·',timeout=120000)
  click('mgr-generate');expect(el('mgr-preview-status')).to_have_text('實際輸出第 1 / 2 頁',timeout=120000)
  check('exact 100000000-byte aggregate valid PDFs merged');print('MEASURE exact aggregate seconds',round(time.monotonic()-start,2),flush=True)
  home();click('manager-card');el('mgr-input').set_input_files(str(many));expect(el('mgr-status')).to_contain_text('頁數超出安全限制',timeout=30000)
  check('1001-page document rejected atomically',el('mgr-generate').is_disabled())
  home();click('convert-card');el('dt-pdf').set_input_files(str(large));expect(el('dt-source-list')).to_contain_text('1 頁',timeout=30000);click('dt-generate')
  wait_pred(p,"()=>document.getElementById('dt-generate').disabled===false",60000)
  print('OVERSIZED IMAGE STATUS',el('dt-status').inner_text(),flush=True)
  check('oversized decoded image yields no incomplete output',p.locator('.dt-result-row').count()==0 and '1,600 萬像素' in el('dt-status').inner_text())
  home();click('compress-card');el('dt-pdf').set_input_files(str(large));expect(el('dt-source-list')).to_contain_text('1 頁',timeout=30000);el('dt-compress-mode').select_option('raster');el('dt-raster-ack').check();click('dt-generate');expect(el('dt-status')).to_contain_text('1,600 萬像素',timeout=30000)
  check('raster compression rejects same oversized image',p.locator('.dt-result-row').count()==0)
  home();click('convert-card');el('dt-pdf').set_input_files(str(a));expect(el('dt-source-list')).to_contain_text('1 頁',timeout=30000);click('dt-generate');home();click('editor-card');expect(el('editor-panel')).to_be_visible();check('cross-workspace cancel prevents stale D output',el('dt-results').locator('*').count()==0 and el('ed-generate').is_disabled())
  home();check('no app persistent data',all(v==0 for v in state(p).values()));p.reload();ready(p);check('reload starts empty',el('file-list').locator('*').count()==0 and el('dt-results').locator('*').count()==0)
  check('only exact static GETs with no payload or private markers',not unexpected and all(m=='GET' and not body and 'SYNTHETIC_PRIVATE_MARKER' not in url and 'local-private-' not in url for m,url,body in requests))
  check('no PDF-triggered dialog or uncaught error',not errors and not dialogs)
  check('all original sources byte-identical',all(hashlib.sha256(f.read_bytes()).hexdigest()==h for f,h in hashes.items()))
  hosted_end(check,p,unexpected,requests)
  ctx.close()
  if HOSTED:
   browser.close()
   print('HOSTED E excludes local-only probe routes and SW injection; separate-origin actual checks in e7_hosted_origin_test.py',flush=True)
   print('E_HOSTED_RESULT',n,'PASS',flush=True)
   raise SystemExit(0)
  # Local synthetic security fixtures, separate from document traffic.
  ctx=browser.new_context();page=ctx.new_page();page.goto(other+'/__probe/parent')
  same=page.evaluate("""async url=>{const f=document.createElement('iframe');f.src=url;document.body.append(f);await new Promise(r=>f.onload=r);return {readable:!!f.contentDocument?.querySelector('#main'),blocked:f.contentDocument?.querySelector('#main')?.hidden}}""",other+'/pdf-toolbox-eric/')
  check('meta-only sibling reads DOM but gate hides tools',same['readable'] and same['blocked'])
  isolated=page.evaluate("""async url=>{const f=document.createElement('iframe');f.src=url;document.body.append(f);await new Promise(r=>f.onload=r);return !f.contentDocument}""",origin+'/')
  check('separate-origin document unreadable from sibling',isolated)
  page.goto(origin+'/__probe/parent');result=page.evaluate("""async url=>{const f=document.createElement('iframe');f.src=url;document.body.append(f);await new Promise(r=>f.onload=r);return !f.contentDocument?.querySelector('#main')}""",origin+'/')
  check('HTTP frame-ancestors/XFO blocks same-origin framing',result)
  page.goto(origin+'/');ready(page)
  result=page.evaluate("""async url=>{const w=new Worker('./worker-probe.js');return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{w.terminate();reject(Error('worker timed out'))},5000);w.onmessage=e=>{clearTimeout(timer);w.terminate();resolve(e.data)};w.postMessage(url)})}""",other+'/__probe/ping')
  check('worker HTTP CSP blocks local cross-origin fetch',result=='blocked')
  page.goto(other+'/__probe/parent');page.evaluate("""async()=>{await navigator.serviceWorker.register('/__probe/sw.js',{scope:'/'});await navigator.serviceWorker.ready}""")
  page.goto(other+'/pdf-toolbox-eric/');expect(page.locator('#security-status')).to_contain_text('Service Worker',timeout=30000);check('preexisting root SW blocks file handling',page.locator('#main').is_hidden() and page.locator('#file-input').is_disabled())
  ctx.close()
  ctx=browser.new_context();page=ctx.new_page();page.goto(other+'/pdf-toolbox-eric/');ready(page);page.locator('#file-input').set_input_files(str(a));expect(page.locator('#progress-text')).to_contain_text('第 1 / 1 頁',timeout=30000)
  page.evaluate("""async()=>{await navigator.serviceWorker.register('/__probe/sw.js',{scope:'/'});await navigator.serviceWorker.ready}""")
  expect(page.locator('#security-status')).to_contain_text('Service Worker',timeout=30000);wait_pred(page,"()=>document.getElementById('canvas').width===0 && document.getElementById('file-list').children.length===0")
  check('new controller revokes active UI and clears references',page.locator('#main').is_hidden() and page.locator('#file-input').is_disabled())
  ctx.close();browser.close()
  for name in ['webkit','firefox']:
   try:
    engine=getattr(pw,name);br=engine.launch(headless=True)
   except Exception as e:
    print('UNAVAILABLE',name,str(e).splitlines()[0],flush=True);continue
   print('BROWSER',name,br.version,flush=True)
   co=br.new_context(viewport={'width':390,'height':844},accept_downloads=True);pg=co.new_page()
   pg.goto(origin+'/');ready(pg)
   pg.locator('#file-input').set_input_files(str(a));expect(pg.locator('#progress-text')).to_contain_text('第 1 / 1 頁',timeout=45000)
   check(name+' mobile-width actual PDF rendering',pg.locator('#canvas').evaluate('c=>c.width>0&&c.height>0') and pg.evaluate('document.documentElement.scrollWidth<=innerWidth+1'))
   pg.locator('#to-manager').click();expect(pg.locator('#mgr-count')).to_contain_text('1 頁 ·',timeout=45000);pg.locator('#mgr-generate').click();expect(pg.locator('#mgr-preview-status')).to_contain_text('實際輸出第 1 / 1 頁',timeout=45000)
   with pg.expect_download() as q:pg.get_by_role('button',name='下載輸出 1',exact=True).click()
   with fitz.open(q.value.path()) as d:check(name+' actual downloaded PDF',len(d)==1 and 'A 1' in d[0].get_text())
   co.close();br.close()
 secure.shutdown();neutral.shutdown()
print('E_BROWSER_RESULT',n,'PASS',flush=True)
