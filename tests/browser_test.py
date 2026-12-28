"""Local Chromium regression. Synthetic documents only; no external network."""
from pathlib import Path
from functools import partial
import http.server, threading, tempfile, json, time, os, re
import fitz
from PIL import Image
from io import BytesIO
from playwright.sync_api import sync_playwright, expect
from urllib.parse import urlparse
from e7_hosted_support import start_server, stop_server, launch, allowed_request, hosted_end
ROOT=Path(__file__).resolve().parents[1]
pass_count=0
def check(label, assertion):
 global pass_count
 assert assertion, label
 pass_count+=1
 print('PASS',label,flush=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args): pass
def create_pdf(path,encrypted=False):
 doc=fitz.open()
 for i in range(7):
  p=doc.new_page(width=600 if i!=1 else 800,height=800 if i!=1 else 600)
  p.insert_text((35,55), f"SYNTHETIC_PRIVATE_MARKER_4721 page {i+1}", fontsize=18)
  p.draw_rect(fitz.Rect(35,85,240,150),color=(.1,.5,.3),fill=(.8,.9,.8))
  if i==0:p.insert_text((35,190),'繁體中文測試',fontname='china-t',fontsize=20)
  if i==2:
   picture=BytesIO();Image.new('RGB',(200,100),(22,120,80)).save(picture,format='PNG')
   p.insert_image(fitz.Rect(35,200,235,300),stream=picture.getvalue())
  if i==0:p.insert_link({"kind":fitz.LINK_URI,"from":fitz.Rect(35,85,240,150),"uri":"https://example.invalid/SYNTHETIC_PRIVATE_MARKER_4721"})
 if not encrypted:
  # Innocuous probe showing whether an embedded OpenAction executes.
  x=doc.get_new_xref();doc.update_object(x,r'<< /S /JavaScript /JS (app.alert\("synthetic probe"\)) >>')
  doc.xref_set_key(doc.pdf_catalog(),'OpenAction',f'{x} 0 R')
 if encrypted:doc.save(path,encryption=fitz.PDF_ENCRYPT_AES_256,owner_pw="ownerpass",user_pw="testpass")
 else:doc.save(path)
 doc.close()
with tempfile.TemporaryDirectory() as tmp:
 t=Path(tmp)
 create_pdf(t/'synthetic.pdf');create_pdf(t/'encrypted.pdf',True)
 (t/'fake.pdf').write_bytes(b'not pdf')
 (t/'broken.pdf').write_bytes(b'%PDF-1.7\ninvalid')
 # Files have valid header but oversized size; no full read should be needed.
 for name,size in [('huge.pdf',100_000_001),('sixty.pdf',60_000_000),('sixty2.pdf',60_000_000)]:
  with open(t/name,'wb') as f:f.write(b'%PDF-1.7\n');f.truncate(size)
 # Make a genuinely valid 100 MB PDF by inserting a long comment before the
 # xref table. Object offsets stay unchanged; the startxref offset is revised.
 original=(t/'synthetic.pdf').read_bytes()
 m=re.search(rb'startxref\s+(\d+)\s+%%EOF\s*$',original)
 assert m
 offset=int(m.group(1));assert original[offset:offset+4]==b'xref'
 target=100_000_000
 padding=target-len(original)
 while True:
  revised=str(offset+padding).encode()
  corrected=target-len(original)-(len(revised)-len(m.group(1)))
  if corrected==padding:break
  padding=corrected
 with open(t/'exact100.pdf','wb') as f:
  f.write(original[:offset]); f.write(b'%' + b' '*(padding-2) + b'\n')
  f.write(original[offset:m.start(1)]);f.write(revised);f.write(original[m.end(1):])
 assert (t/'exact100.pdf').stat().st_size==target
 server,origin=start_server(lambda: http.server.ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT/'dist'))))
 with sync_playwright() as p:
  browser=launch(p.chromium,executable_path=os.environ.get('CHROMIUM_BIN','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage'])
  ctx=browser.new_context(viewport={'width':1280,'height':900})
  requests=[]; errors=[]; dialogs=[]; remote=[]
  def route(r):
   if allowed_request(r.request,origin):r.continue_()
   else:remote.append(r.request.url);r.abort()
  ctx.route('**/*',route)
  page=ctx.new_page()
  ctx.on('request',lambda r:requests.append((r.method,r.url,r.post_data)))
  page.on('pageerror',lambda e:errors.append(str(e)))
  page.on('dialog',lambda d:(dialogs.append(d.message),d.dismiss()))
  page.goto(origin+'/')
  expect(page.get_by_role('heading',name='開啟文件')).to_be_visible()
  check('desktop home',page.locator('#home-panel').is_visible())
  page.screenshot(path=str(ROOT/'.tmp'/'home.png'),full_page=True)
  page.locator('#theme').click()
  check('dark mode responsive',page.locator('html').get_attribute('data-theme')=='dark')
  page.locator('#theme').click()
  page.locator('#privacy-top').click();expect(page.locator('#info-dialog')).to_be_visible();page.locator('#dialog-close').click()
  check('privacy dialog',not page.locator('#info-dialog').is_visible())
  page.locator('#file-input').set_input_files(str(t/'fake.pdf'))
  expect(page.locator('#home-status')).to_contain_text('非 PDF')
  check('invalid PDF header rejected',page.locator('#home-panel').is_visible())
  page.locator('#file-input').set_input_files(str(t/'huge.pdf'))
  expect(page.locator('#home-status')).to_contain_text('超過 100 MB')
  check('oversize rejected',page.locator('#home-panel').is_visible())
  page.locator('#file-input').set_input_files([str(t/'sixty.pdf'),str(t/'sixty2.pdf')])
  expect(page.locator('#home-status')).to_contain_text('合計超過')
  check('aggregate cap rejected',page.locator('#home-panel').is_visible())
  page.locator('#file-input').set_input_files(str(t/'synthetic.pdf'))
  expect(page.locator('#progress-text')).to_contain_text('第 1 / 7 頁',timeout=30000)
  check('synthetic 7 page PDF rendered',page.locator('#canvas').evaluate('(c)=>c.width>0&&c.height>0'))
  check('canvas has actual drawn pixels',page.locator('#canvas').evaluate("""c=>{let a=c.getContext('2d').getImageData(0,0,c.width,c.height).data;for(let i=0;i<a.length;i+=4)if(a[i]<200&&a[i+1]<210&&a[i+2]<210)return true;return false}"""))
  expect(page.locator('#thumb-list button')).to_have_count(5)
  check('bounded thumbnail window',page.locator('#thumb-list button').count()==5)
  page.screenshot(path=str(ROOT/'.tmp'/'viewer.png'),full_page=True)
  page.locator('#next').click();expect(page.locator('#progress-text')).to_contain_text('第 2 / 7 頁')
  check('next page + landscape',page.locator('#canvas').evaluate('(c)=>c.width>c.height'))
  page.locator('#next').click();expect(page.locator('#progress-text')).to_contain_text('第 3 / 7 頁')
  check('raster image page renders',page.locator('#canvas').evaluate('(c)=>c.width>0&&c.height>0'))
  page.locator('#prev').click();expect(page.locator('#progress-text')).to_contain_text('第 2 / 7 頁')
  page.locator('#rotate').click();expect(page.locator('#progress-text')).to_contain_text('第 2 / 7 頁')
  page.wait_for_function("document.querySelector('#canvas').height>document.querySelector('#canvas').width && document.querySelector('#canvas').width>0")
  check('rotation preview',True)
  page.locator('#zoom-in').click();expect(page.locator('#zoom-label')).to_have_text('125%')
  page.locator('#fit').click();expect(page.locator('#zoom-label')).to_have_text('100%')
  check('zoom and fit',True)
  page.locator('#page-no').fill('7');page.locator('#page-no').press('Tab')
  expect(page.locator('#progress-text')).to_contain_text('第 7 / 7 頁');check('jump page',page.locator('#next').is_disabled())
  check('embedded action not executed',not dialogs)
  check('no clickable PDF annotation overlay',page.locator('#viewer-area a').count()==0)
  page.locator('#choose-work').is_enabled()
  page.locator('#file-input').set_input_files(str(t/'synthetic.pdf'))
  expect(page.locator('#file-list li')).to_have_count(2)
  page.locator('#file-list li').nth(1).locator('.file-select').click()
  expect(page.locator('#progress-text')).to_contain_text('第 1 / 7 頁')
  check('switch active document',page.locator('#file-list .active').count()==1)
  page.locator('#file-list li').nth(0).locator('.file-remove').click();expect(page.locator('#file-list li')).to_have_count(1)
  check('remove file',True)
  page.locator('#clear').click();expect(page.locator('#file-list li')).to_have_count(0)
  check('clear releases UI',page.locator('#canvas').evaluate('(c)=>c.width===0&&c.height===0') and page.locator('#thumb-list button').count()==0)
  page.locator('#file-input').set_input_files(str(t/'encrypted.pdf'))
  expect(page.locator('#work-status')).to_contain_text('需要密碼',timeout=30000)
  check('encrypted PDF rejected',True)
  page.locator('#clear').click();page.locator('#file-input').set_input_files(str(t/'broken.pdf'))
  expect(page.locator('#work-status')).to_contain_text('無法解析',timeout=30000)
  check('damaged PDF rejected',True)
  page.locator('#clear').click();page.locator('#file-input').set_input_files(str(t/'synthetic.pdf'))
  expect(page.locator('#progress-text')).to_contain_text('第 1 / 7 頁')
  page.reload();expect(page.locator('#home-panel')).to_be_visible()
  check('reload discards working state',page.locator('#file-list li').count()==0 and page.locator('#canvas').evaluate('(c)=>c.width===0'))
  check('no persistent file or preferences',page.evaluate("""async()=>localStorage.length===0&&sessionStorage.length===0&&(await indexedDB.databases()).length===0&&(await caches.keys()).length===0&&(await navigator.serviceWorker.getRegistrations()).length===0"""))
  check('no external network requests',not remote)
  check('only GET requests to static assets',all(m=='GET' and u.startswith(origin+'/') and not body and 'SYNTHETIC_PRIVATE_MARKER' not in u for m,u,body in requests))
  check('no uncaught browser errors',not errors)
  # Real exact-size browser acceptance; memory and speed are device-specific.
  page.locator('#file-input').set_input_files(str(t/'exact100.pdf'))
  expect(page.locator('#capacity')).to_contain_text('100 MB / 100 MB',timeout=30000)
  expect(page.locator('#progress-text')).to_contain_text('第 1 / 7 頁',timeout=60000)
  check('valid PDF exactly 100 MB rendered',page.locator('#canvas').evaluate('(c)=>c.width>0'))
  page.locator('#clear').click();expect(page.locator('#file-list li')).to_have_count(0)
  check('100 MB PDF clear',page.locator('#canvas').evaluate('(c)=>c.width===0'))
  page.locator('#file-input').set_input_files(str(t/'exact100.pdf'))
  expect(page.locator('#cancel')).to_be_visible(timeout=15000)
  page.locator('#cancel').click()
  expect(page.locator('#progress-text')).to_contain_text('已取消')
  check('cancel active PDF load',page.locator('#canvas').evaluate('(c)=>c.width===0'))
  page.locator('#clear').click()
  expect(page.locator('#file-list li')).to_have_count(0)
  page.locator('#file-input').set_input_files({'name':'<img onerror=alert(1)>.pdf','mimeType':'application/pdf','buffer':(t/'synthetic.pdf').read_bytes()})
  expect(page.locator('#progress-text')).to_contain_text('第 1 / 7 頁')
  check('filename rendered as text',page.locator('#file-list img').count()==0 and '<img onerror=alert(1)>.pdf' in page.locator('#file-list').inner_text())
  page.locator('#clear').click()
  expect(page.locator('#file-list li')).to_have_count(0)
  page.locator('#file-input').set_input_files(str(t/'synthetic.pdf'))
  expect(page.locator('#progress-text')).to_contain_text('第 1 / 7 頁')
  for n in [2,3,4,1,7]:
   page.locator('#page-no').fill(str(n));page.locator('#page-no').press('Tab')
  expect(page.locator('#progress-text')).to_contain_text('第 7 / 7 頁',timeout=30000)
  check('rapid page change settles correctly',page.locator('#canvas').evaluate('(c)=>c.width>0'))
  page.locator('#file-input').set_input_files(str(t/'synthetic.pdf'))
  expect(page.locator('#file-list li')).to_have_count(2)
  page.locator('#file-list li').nth(1).locator('.file-select').click()
  if page.locator('#cancel').is_visible():page.locator('#cancel').click()
  page.locator('#clear').click();expect(page.locator('#file-list li')).to_have_count(0)
  page.wait_for_timeout(250)
  check('rapid select/cancel/clear leaves no retained canvas',page.locator('#canvas').evaluate('(c)=>c.width===0&&c.height===0') and page.locator('#thumb-list button').count()==0)
  check('no errors after stress sequence',not errors)
  check('no outgoing requests or POST after stress sequence',not remote and all(m=='GET' and u.startswith(origin+'/') and not body and 'SYNTHETIC_PRIVATE_MARKER' not in u for m,u,body in requests))
  page.set_viewport_size({'width':390,'height':844});page.reload()
  expect(page.locator('#home-panel')).to_be_visible(timeout=30000)
  check('mobile no horizontal overflow',page.evaluate('document.documentElement.scrollWidth<=innerWidth'))
  page.screenshot(path=str(ROOT/'.tmp'/'mobile.png'),full_page=True)
  page.locator('#file-input').set_input_files(str(t/'synthetic.pdf'))
  expect(page.locator('#progress-text')).to_contain_text('第 1 / 7 頁',timeout=30000)
  check('mobile preview',page.locator('#canvas').evaluate('(c)=>c.width>0'))
  check('mobile work no horizontal overflow',page.evaluate('document.documentElement.scrollWidth<=innerWidth'))
  check('no external network during mobile preview',not remote)
  allow={'/'}|{'/'+item['path'] for item in json.loads((ROOT/'dist'/'asset-manifest.json').read_text())}
  check('all observed requests use exact static asset paths',all(urlparse(u).path in allow and not urlparse(u).query and not urlparse(u).fragment for _,u,_ in requests))
  probe=page.evaluate("async()=>{try{await fetch('https://example.invalid/csp-probe');return false}catch{return true}}")
  check('external CSP fetch probe blocked before network',probe and not remote)
  hosted_end(check,page,remote,requests)
  browser.close()
 stop_server(server)
print(f'{pass_count}/{pass_count} browser checks PASS')
