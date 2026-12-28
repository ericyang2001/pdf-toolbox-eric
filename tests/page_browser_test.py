"""B local browser regression and independently parsed downloads; synthetic PDFs only."""
from pathlib import Path
from functools import partial
import http.server,threading,tempfile,os,json,hashlib,re
import fitz
from playwright.sync_api import sync_playwright,expect
from urllib.parse import urlparse
from e7_hosted_support import start_server, stop_server, launch, allowed_request, hosted_end
ROOT=Path(__file__).resolve().parents[1]
n=0
def check(label,condition=True):
 global n
 assert condition,label
 n+=1;print('PASS',label,flush=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
def make(path,tag,sizes,encrypted=False):
 doc=fitz.open()
 for i,(w,h,r) in enumerate(sizes):
  p=doc.new_page(width=w,height=h);p.insert_text((40,60),f'SYNTHETIC_PRIVATE_MARKER {tag}{i+1}',fontsize=8)
  p.draw_rect(fitz.Rect(40,90,200,180),fill=(.2,.65,.4));p.set_rotation(r)
  if i==0:
   p.insert_link({'kind':fitz.LINK_URI,'from':fitz.Rect(40,90,200,180),'uri':'https://example.invalid/SYNTHETIC_PRIVATE_MARKER'})
   p.add_text_annot((90,200),'synthetic annotation')
 if encrypted:doc.save(path,encryption=fitz.PDF_ENCRYPT_AES_256,owner_pw='owner',user_pw='user')
 else:
  x=doc.get_new_xref();doc.update_object(x,r'<< /S /JavaScript /JS (app.alert\("synthetic probe"\)) >>');doc.xref_set_key(doc.pdf_catalog(),'OpenAction',f'{x} 0 R');doc.save(path)
 doc.close()
with tempfile.TemporaryDirectory() as tmp:
 t=Path(tmp);a=t/'Synthetic-A.pdf';b=t/'Synthetic-B.pdf';c=t/'Synthetic-C.pdf';enc=t/'encrypted.pdf'
 make(a,'A',[(600,800,0),(700,500,90),(400,600,0)]);make(b,'B',[(200,300,180),(300,400,0)]);make(c,'C',[(500,500,0)]);make(enc,'E',[(300,400,0)],True)
 (t/'fake.pdf').write_bytes(b'not PDF');(t/'broken.pdf').write_bytes(b'%PDF-1.7\ninvalid')
 for name,size in [('huge.pdf',100_000_001),('sixty.pdf',60_000_000),('sixty2.pdf',60_000_000)]:
  with open(t/name,'wb') as f:f.write(b'%PDF-1.7\n');f.truncate(size)
 # A valid exact-capacity PDF with padded xref comment; not a deceptive header-only fixture.
 original=a.read_bytes();m=re.search(rb'startxref\s+(\d+)\s+%%EOF\s*$',original);assert m
 offset=int(m.group(1));assert original[offset:offset+4]==b'xref'
 target=100_000_000;padding=target-len(original)
 while True:
  revised=str(offset+padding).encode();corrected=target-len(original)-(len(revised)-len(m.group(1)))
  if corrected==padding:break
  padding=corrected
 exact=t/'exact100.pdf'
 with open(exact,'wb') as f:
  f.write(original[:offset]);f.write(b'%'+b' '*(padding-2)+b'\n');f.write(original[offset:m.start(1)]);f.write(revised);f.write(original[m.end(1):])
 assert exact.stat().st_size==target
 hashes={f:hashlib.sha256(f.read_bytes()).hexdigest() for f in [a,b,c]}
 server,origin=start_server(lambda: http.server.ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT/'dist'))))
 with sync_playwright() as p:
  browser=launch(p.chromium,executable_path=os.environ.get('CHROMIUM_BIN','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage'])
  ctx=browser.new_context(viewport={'width':1280,'height':900},accept_downloads=True)
  remote=[];requests=[];errors=[];dialogs=[]
  def route(r):
   if allowed_request(r.request,origin):r.continue_()
   else:remote.append(r.request.url);r.abort()
  ctx.route('**/*',route);ctx.on('request',lambda r:requests.append((r.method,r.url,r.post_data)))
  page=ctx.new_page();page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:(dialogs.append(d.message),d.dismiss()))
  def el(id):return page.locator('#'+id)
  def click(id):el(id).click()
  def load(*paths):el('mgr-input').set_input_files([str(f) for f in paths])
  def pages(count):expect(el('mgr-count')).to_contain_text(str(count)+' 頁 ·',timeout=30000)
  def sel(index):page.locator('.page-checkbox').nth(index-1).check()
  def mode(value):page.locator('input[name=mgr-mode][value='+value+']').check()
  def generate(count,docpages):
   click('mgr-generate');expect(page.locator('.result-row')).to_have_count(count,timeout=30000)
   expect(el('mgr-preview-status')).to_have_text(f'實際輸出第 1 / {docpages} 頁',timeout=30000)
  def download(index=1):
   with page.expect_download() as info:page.get_by_role('button',name=f'下載輸出 {index}',exact=True).click()
   with fitz.open(info.value.path()) as doc:
    markers=[];dimensions=[]
    for pg in doc:
     markers.append(pg.get_text().strip().replace('SYNTHETIC_PRIVATE_MARKER ',''))
     dimensions.append((round(pg.mediabox.width,2),round(pg.mediabox.height,2),pg.rotation))
     assert not pg.get_links() and not list(pg.annots() or [])
    assert doc.xref_get_key(doc.pdf_catalog(),'OpenAction')[0]=='null'
    return markers,dimensions
  page.goto(origin+'/');click('manager-card');expect(el('manager-panel')).to_be_visible();check('B workspace open')
  check('no empty output',el('mgr-generate').is_disabled())
  load(t/'huge.pdf');expect(el('mgr-status')).to_contain_text('超過 100 MB');pages(0);check('single input >100 MB refused')
  load(t/'sixty.pdf',t/'sixty2.pdf');expect(el('mgr-status')).to_contain_text('合計超過');pages(0);check('aggregate >100 MB refused')
  load(a,t/'fake.pdf');expect(el('mgr-status')).to_contain_text('非 PDF');pages(0);check('atomic batch header failure')
  load(a,enc);expect(el('mgr-status')).to_contain_text('加密 PDF');pages(0);check('atomic encrypted batch rejected')
  load(t/'broken.pdf');expect(el('mgr-status')).to_contain_text('無法解析');pages(0);check('damaged document rejected')
  load(a,b);pages(5);expect(page.locator('.manager-page')).to_have_count(5)
  expect(page.locator('.page-thumb span:visible')).to_have_count(0,timeout=30000)
  check('five local thumbnails and two sources',page.locator('.source-list li').count()==2)
  page.screenshot(path=str(ROOT/'.tmp'/'b-manager.png'),full_page=True)
  generate(1,5);markers,dim=download();print('OUTPUT',markers,dim,flush=True)
  check('independent parser verifies merged text and dimensions',markers==['A1','A2','A3','B1','B2'] and dim==[(600,800,0),(700,500,90),(400,600,0),(200,300,180),(300,400,0)])
  check('output excludes links, annotations and catalog action')
  click('mgr-preview-next');expect(el('mgr-preview-status')).to_have_text('實際輸出第 2 / 5 頁');check('actual output next page')
  click('mgr-preview-prev');expect(el('mgr-preview-status')).to_have_text('實際輸出第 1 / 5 頁');check('actual output previous page')
  page.screenshot(path=str(ROOT/'.tmp'/'b-preview.png'),full_page=True)
  sel(2);click('mgr-cw');check('output invalidated after rotation',page.locator('.result-row').count()==0)
  click('mgr-duplicate');pages(6);click('mgr-deselect');sel(3);click('mgr-ccw');click('mgr-deselect');sel(4);click('mgr-delete');pages(5)
  page.get_by_role('button',name='將第 5 頁往前移').click();page.locator('.manager-page').nth(0).drag_to(page.locator('.manager-page').nth(4))
  check('reordering by arrow and drag')
  sel(2);load(c);pages(6);check('insert source PDF at selected position')
  sel(3);el('mgr-landscape').check();click('mgr-blank');pages(7);click('mgr-deselect')
  generate(1,7);markers,dim=download();print('OUTPUT',markers,dim,flush=True)
  check('combined edits verified by independent parser',markers==['A2','A2','C1','','B2','B1','A1'] and dim==[(700,500,180),(700,500,90),(500,500,0),(841.89,595.28,0),(300,400,0),(200,300,180),(600,800,0)])
  mode('extract');sel(7);sel(3);generate(1,2);check('extract in work order',download()[0]==['C1','A1'])
  mode('split');el('mgr-split').fill('4-5,1-2');generate(2,2)
  check('split PDF 1 correct',download(1)[0]==['','B2']);check('split PDF 2 correct',download(2)[0]==['A2','A2'])
  page.get_by_role('button',name='預覽輸出 2').click();expect(el('mgr-preview-title')).to_have_text('PDF-Tool-Box-02.pdf');expect(el('mgr-preview-status')).to_contain_text('實際輸出第');check('select split preview')
  el('mgr-split').fill('1-3,3-4');click('mgr-generate');expect(el('mgr-status')).to_contain_text('不得重疊');check('overlap blocked')
  el('mgr-split').fill('0-2');click('mgr-generate');expect(el('mgr-status')).to_contain_text('超出');check('out-of-range blocked')
  mode('all');click('mgr-select-all');click('mgr-duplicate');pages(14)
  expect(page.locator('.manager-page')).to_have_count(8);click('mgr-next-window');expect(page.locator('.manager-page')).to_have_count(6);click('mgr-prev-window');check('bounded thumbnail window and pagination',page.locator('.manager-page').count()==8)
  page.locator('.source-remove').nth(2).click();pages(12);check('removing source removes its work pages')
  click('mgr-clear');pages(0);check('clear releases sources, output and preview',page.locator('.source-list li').count()==0 and page.locator('.result-row').count()==0 and el('mgr-preview-canvas').evaluate('(c)=>c.width===0'))
  click('mgr-blank');pages(1);generate(1,1);check('blank only PDF verified',download()[0]==[''])
  click('home');expect(el('home-panel')).to_be_visible();click('manager-card');pages(0);check('home clears working data')
  load(a);pages(3);page.reload();expect(el('home-panel')).to_be_visible();click('manager-card');pages(0);check('reload drops all document state')
  click('home');expect(el('home-panel')).to_be_visible();el('file-input').set_input_files(str(a));expect(el('progress-text')).to_contain_text('第 1 / 3 頁');click('to-manager');pages(3);check('A preview transfers local file into B workspace')
  click('mgr-clear');load(exact);expect(el('mgr-count')).to_contain_text('3 頁 ·',timeout=120000)
  expect(el('mgr-capacity')).to_have_text('100 MB / 100 MB');generate(1,3)
  check('actual 100 MB valid PDF processed and output independently verified',download()[0]==['A1','A2','A3'])
  load(b);expect(el('mgr-status')).to_contain_text('合計超過');pages(3);check('existing 100 MB plus additional input rejected')
  click('mgr-clear');load(exact);expect(el('mgr-cancel')).to_be_visible(timeout=15000);click('mgr-cancel');pages(0)
  check('cancel background inspection discards pending input',page.locator('.source-list li').count()==0 and page.locator('.result-row').count()==0)
  el('mgr-input').set_input_files({'name':'<img onerror=alert(1)>.pdf','mimeType':'application/pdf','buffer':a.read_bytes()});pages(3)
  check('untrusted filename rendered only as text',page.locator('.source-list img,.manager-page img').count()==0 and '<img onerror=alert(1)>.pdf' in el('mgr-sources').inner_text())
  check('source bytes unchanged',all(hashlib.sha256(f.read_bytes()).hexdigest()==h for f,h in hashes.items()))
  check('no embedded dialogs',not dialogs)
  check('no persistence',page.evaluate("""async()=>localStorage.length===0&&sessionStorage.length===0&&(await indexedDB.databases()).length===0&&(await caches.keys()).length===0&&(await navigator.serviceWorker.getRegistrations()).length===0"""))
  check('no external requests',not remote)
  check('no document-bearing network requests',all(m=='GET' and u.startswith(origin+'/') and not body and 'SYNTHETIC_PRIVATE_MARKER' not in u for m,u,body in requests))
  allowed={'/','/asset-manifest.json'}|{'/'+e['path'] for e in json.loads((ROOT/'dist'/'asset-manifest.json').read_text())}
  check('all request paths are static assets',all(urlparse(u).path in allowed and not urlparse(u).query for _,u,_ in requests))
  check('no uncaught browser errors',not errors)
  page.set_viewport_size({'width':390,'height':844});page.reload();click('manager-card');load(a,b);pages(5)
  expect(page.locator('.page-thumb span:visible')).to_have_count(0,timeout=30000)
  check('mobile width no overflow',page.evaluate('document.documentElement.scrollWidth<=innerWidth'))
  page.screenshot(path=str(ROOT/'.tmp'/'b-mobile.png'),full_page=True)
  sel(1);click('mgr-cw');generate(1,5);check('mobile-width edit and output',download()[1][0]==(600,800,90))
  check('mobile no overflow after output',page.evaluate('document.documentElement.scrollWidth<=innerWidth'))
  hosted_end(check,page,remote,requests)
  ctx.close();browser.close()
 stop_server(server)
print(f'B_BROWSER {n}/{n} PASS',flush=True)
