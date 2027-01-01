import {manager} from './manager.mjs';
import {editor} from './editor.mjs';
import {documentTools} from './document-tools.mjs';
import {MAX_BYTES,formatSize,validateFiles} from './file-policy.mjs';
import {startPdf,validateDocument,preparePage} from './pdf-engine.mjs';
const $=id=>document.getElementById(id);
const ui={home:$('home-panel'),work:$('work-panel'),input:$('file-input'),canvas:$('canvas'),area:$('viewer-area'),status:$('work-status'),homeStatus:$('home-status'),list:$('file-list'),thumbs:$('thumb-list'),progress:$('progress-text')};
let files=[],current=null,doc=null,loadTask=null,renderTask=null,thumbTask=null,docEpoch=0,renderEpoch=0,selectEpoch=0;
let loading=false,rendering=false,thumbRendering=false,selecting=false,pageNo=1,zoom=1,rotation=0,seq=0;
let cleanupBarrier=Promise.resolve();
const status=(message='',error=false)=>{for(const node of [ui.status,ui.homeStatus]){node.textContent=message;node.classList.toggle('error',error);}};
const progress=message=>{ui.progress.textContent=message;};
function clearCanvas(canvas){canvas.width=0;canvas.height=0;}
function clearThumbs(){for(const c of ui.thumbs.querySelectorAll('canvas'))clearCanvas(c);ui.thumbs.replaceChildren();}
let renderBarrier=Promise.resolve();
function cancelRender(){
 const tasks=[renderTask,thumbTask].filter(Boolean);
 for(const task of tasks)try{task.cancel();}catch{}
 renderTask=null;thumbTask=null;rendering=false;thumbRendering=false;
 renderBarrier=Promise.allSettled([renderBarrier,...tasks.map(t=>t.promise)]).then(()=>{});
 return renderBarrier;
}
async function closeDocument(){
 renderEpoch++;const cancelled=cancelRender();
 const task=loadTask;loadTask=null;doc=null;current=null;
 loading=false;clearCanvas(ui.canvas);clearThumbs();$('preview-placeholder').hidden=false;
 // Release the previous task and worker before another document starts loading.
 const previous=cleanupBarrier;
 cleanupBarrier=(async()=>{await previous;await cancelled; if(task)try{await task.destroy();}catch{}})();
 await cleanupBarrier;
}
function updateControls(){
 const available=!!doc&&!loading;
 for(const id of ['prev','next','page-no','zoom-in','zoom-out','fit','rotate'])$(id).disabled=!available;
 $('prev').disabled=!available||pageNo<=1;$('next').disabled=!available||pageNo>=doc.numPages;
 $('zoom-in').disabled=!available||zoom>=2;$('zoom-out').disabled=!available||zoom<=.5;
 if(document.activeElement!==$('page-no'))$('page-no').value=pageNo;$('page-no').max=doc?.numPages||1;$('page-count').textContent='/ '+(doc?.numPages||'—');
 $('zoom-label').textContent=Math.round(zoom*100)+'%';
 $('cancel').hidden=!(loading||rendering||thumbRendering);$('to-editor').disabled=!current||loading;
 for(const id of ['choose-home','choose-work','preview-card'])$(id).disabled=selecting;
}
function updateFiles(){
 const total=files.reduce((sum,f)=>sum+f.file.size,0);
 $('capacity').textContent=formatSize(total)+' / 100 MB';$('capacity-bar').value=total;
 ui.list.replaceChildren();
 for(const entry of files){
  const li=document.createElement('li');li.className='file-row';
  const b=document.createElement('button');b.className='file-select'+(entry===current?' active':'');b.title=entry.file.name;
  b.setAttribute('aria-pressed',String(entry===current));
  const name=document.createElement('span');name.textContent=entry.file.name;
  const size=document.createElement('small');size.textContent=formatSize(entry.file.size)+(entry.pages?' · '+entry.pages+' 頁':'');
  b.append(name,size);b.addEventListener('click',()=>void openDocument(entry));
  const x=document.createElement('button');x.className='file-remove';x.textContent='×';x.setAttribute('aria-label','移除 '+entry.file.name);x.addEventListener('click',()=>void removeFile(entry));
  li.append(b,x);ui.list.append(li);
 }
 updateControls();
}
function setHomeVisible(visible){ui.home.hidden=!visible;$('floating-home').hidden=visible;}
function showWork(){setHomeVisible(false);ui.work.hidden=false;}
async function addFiles(list){
 if(selecting||!list.length)return;
 const token=++selectEpoch;selecting=true;updateControls();status('正在檢查檔案…');
 try{
  await validateFiles(files.map(e=>e.file),list,()=>token===selectEpoch);
  if(token!==selectEpoch)return;
  const newEntries=list.map(file=>({file,id:++seq,pages:null}));
  files.push(...newEntries);showWork();updateFiles();status('檔案已選取，僅於本機處理。');
  if(!current)await openDocument(newEntries[0]);
 }catch(e){if(token===selectEpoch)status(e.name==='AbortError'?'已取消。':String(e.message||'檔案檢查失敗。'),true);}
 finally{if(token===selectEpoch){selecting=false;ui.input.value='';updateControls();}}
}
async function openDocument(entry){
 if(!files.includes(entry))return;
 const token=++docEpoch;
 await closeDocument();
 if(token!==docEpoch||!files.includes(entry))return;
 current=entry;pageNo=1;zoom=1;rotation=0;loading=true;updateFiles();progress('讀取本機 PDF…');
 try{
  const bytes=new Uint8Array(await entry.file.arrayBuffer());
  if(token!==docEpoch)return;
  const task=startPdf(bytes);loadTask=task;
  task.onProgress=({loaded,total})=>{if(token===docEpoch&&total>0)progress('解析 PDF '+Math.min(100,Math.round(loaded/total*100))+'%');};
  let passwordNeeded=false;
  task.onPassword=()=>{passwordNeeded=true;void task.destroy().catch(()=>{});};
  let result;
  try{result=await task.promise;}catch(e){if(passwordNeeded)throw Error('此 PDF 需要密碼；V1 預覽尚不支援加密文件。');throw e;}
  if(token!==docEpoch)return;
  validateDocument(result);doc=result;entry.pages=doc.numPages;loading=false;updateFiles();
  status('PDF 已載入。若文件內容異常，請勿使用不完整的預覽。');
  await renderPage();
 }catch(e){
  if(token!==docEpoch)return;
  const message=e?.name==='InvalidPDFException'?'無法解析 PDF，文件可能已損毀。':String(e?.message||'無法解析 PDF。');
  await closeDocument();
  if(token===docEpoch){status(message,true);progress('預覽失敗');updateFiles();}
 }
}
async function renderPage(){
 if(!doc)return;
 const active=doc,token=++renderEpoch;const cancelled=cancelRender();
 rendering=true;updateControls();progress('渲染第 '+pageNo+' 頁…');$('preview-placeholder').hidden=true;
 try{
  await cancelled;if(token!==renderEpoch||active!==doc)return;
  clearCanvas(ui.canvas);clearThumbs();
  const page=await active.getPage(pageNo);
  if(token!==renderEpoch||active!==doc)return;
  renderTask=preparePage(page,ui.canvas,{zoom,rotation,fitWidth:Math.max(160,ui.area.clientWidth-32)});
  await renderTask.promise;
  if(token!==renderEpoch||active!==doc)return;
  renderTask=null;rendering=false;
  progress('第 '+pageNo+' / '+active.numPages+' 頁');updateControls();
  // Keep only a small sliding window of thumbnails, rendered sequentially.
  const start=Math.max(1,Math.min(pageNo-2,active.numPages-4));
  const stop=Math.min(active.numPages,start+4);
  thumbRendering=true;updateControls();
  for(let n=start;n<=stop;n++){
   if(token!==renderEpoch||active!==doc)break;
   const b=document.createElement('button');b.className='thumb'+(n===pageNo?' active':'');b.setAttribute('aria-label','預覽第 '+n+' 頁');
   const c=document.createElement('canvas');c.width=0;c.height=0;
   const label=document.createElement('span');label.textContent='第 '+n+' 頁';b.append(c,label);b.addEventListener('click',()=>gotoPage(n));ui.thumbs.append(b);
   try{
    const p=await active.getPage(n);if(token!==renderEpoch||active!==doc)break;
    thumbTask=preparePage(p,c,{fitWidth:85,thumbnail:true});await thumbTask.promise;
    p.cleanup();
   }catch(e){if(token!==renderEpoch)break;clearCanvas(c);}
  }
  if(token===renderEpoch){page.cleanup();thumbTask=null;thumbRendering=false;updateControls();}
 }catch(e){if(token!==renderEpoch)return;rendering=false;renderTask=null;clearCanvas(ui.canvas);$('preview-placeholder').hidden=false;status('頁面無法安全渲染，請嘗試其他頁面或清除文件。',true);progress('渲染失敗');updateControls();}
}
function gotoPage(n){
 if(!doc)return;
 n=Math.max(1,Math.min(doc.numPages,Math.trunc(Number(n)||1)));pageNo=n;$('page-no').value=pageNo;void renderPage();
}
async function clearAll(goHome=false){
 ++docEpoch;++selectEpoch;selecting=false;files=[];ui.input.value='';await closeDocument();
 pageNo=1;zoom=1;rotation=0;updateFiles();progress('尚無文件');status('已清除工作階段內的文件及預覽。');
 if(goHome){ui.work.hidden=true;setHomeVisible(true);}
}
async function removeFile(entry){
 ++selectEpoch;selecting=false;files=files.filter(f=>f!==entry);
 if(current===entry){++docEpoch;await closeDocument();if(files.length)await openDocument(files[0]);else progress('尚無文件');}
 updateFiles();
}
for(const id of ['choose-home','choose-work','preview-card'])$(id).addEventListener('click',()=>ui.input.click());
ui.input.addEventListener('change',()=>{const list=Array.from(ui.input.files);ui.input.value='';void addFiles(list);});
const zone=$('dropzone');
for(const ev of ['dragover','dragenter'])zone.addEventListener(ev,e=>{e.preventDefault();zone.classList.add('dragover');});
zone.addEventListener('dragleave',()=>zone.classList.remove('dragover'));
zone.addEventListener('drop',e=>{e.preventDefault();zone.classList.remove('dragover');void addFiles(Array.from(e.dataTransfer.files));});
for(const ev of ['dragover','drop'])window.addEventListener(ev,e=>{e.preventDefault();});
$('clear').addEventListener('click',()=>void clearAll());
$('cancel').addEventListener('click',()=>{++docEpoch;void closeDocument().then(()=>{progress('已取消處理，可重新選擇文件。');updateFiles();});});
let navEpoch=0;
function returnHome(){
 ++navEpoch;void manager.hide();void editor.hide();void documentTools.hide();
 void clearAll(true).then(()=>{if(!ui.home.hidden){window.scrollTo(0,0);$('home').focus({preventScroll:true});}});
}
$('home').addEventListener('click',returnHome);
$('floating-home').addEventListener('click',returnHome);
async function openManager(useCurrent=false){
 const token=++navEpoch,originals=useCurrent?files.map(e=>e.file):[];
 await Promise.all([clearAll(true),editor.hide(),documentTools.hide()]);if(token!==navEpoch)return;setHomeVisible(false);ui.work.hidden=true;manager.open(originals);
}
$('manager-card').addEventListener('click',()=>void openManager());
$('to-manager').addEventListener('click',()=>void openManager(true));
async function openEditor(f=null){
 const token=++navEpoch;await Promise.all([clearAll(true),manager.hide(),editor.hide(),documentTools.hide()]);if(token!==navEpoch)return;setHomeVisible(false);ui.work.hidden=true;editor.open(f);
}
$('editor-card').addEventListener('click',()=>void openEditor());
$('to-editor').addEventListener('click',()=>void openEditor(current?.file||null));
manager.setEditHandler(f=>void openEditor(f));
async function openDocumentTools(mode){
 const token=++navEpoch;await Promise.all([clearAll(true),manager.hide(),editor.hide(),documentTools.hide()]);if(token!==navEpoch)return;setHomeVisible(false);ui.work.hidden=true;documentTools.open(mode);
}
$('convert-card').addEventListener('click',()=>void openDocumentTools('pdf-images'));
$('compress-card').addEventListener('click',()=>void openDocumentTools('compress'));
$('document-card').addEventListener('click',()=>void openDocumentTools('stamp'));
$('prev').addEventListener('click',()=>gotoPage(pageNo-1));$('next').addEventListener('click',()=>gotoPage(pageNo+1));
$('page-no').addEventListener('change',e=>gotoPage(e.target.value));
$('page-no').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();gotoPage(e.target.value);e.target.blur();}});
$('zoom-in').addEventListener('click',()=>{zoom=Math.min(2,zoom+.25);void renderPage();});
$('zoom-out').addEventListener('click',()=>{zoom=Math.max(.5,zoom-.25);void renderPage();});
$('fit').addEventListener('click',()=>{zoom=1;void renderPage();});
$('rotate').addEventListener('click',()=>{rotation=(rotation+90)%360;void renderPage();});
$('theme').addEventListener('click',()=>{const dark=document.documentElement.dataset.theme!=='dark';document.documentElement.dataset.theme=dark?'dark':'light';$('theme').setAttribute('aria-label',dark?'切換淺色模式':'切換深色模式');});
const info={
 privacy:['隱私政策',[
  'PDF Tool Box 是免費的純前端工具。選取的 PDF、圖片、檔名及文件操作內容於目前瀏覽器本機處理，沒有文件上傳 API、使用者帳號、資料庫或網站應用程式追蹤統計。',
  '網站會下載必要的靜態程式與資源。Cloudflare Pages 託管服務可能處理 IP、瀏覽器及一般連線資訊；這與文件上傳不同，並不代表完全匿名。',
  '程式不將文件、預覽或工作資料寫入本機持久化儲存。清除、回首頁或重新載入會放棄工作區並釋放程式可控制的資源；瀏覽器、作業系統、下載與同步可能另有保存行為，不能保證鑑識級刪除。',
  '請使用非敏感文件，勿使用真實病患資料或其他機密文件。共享裝置、擴充程式或不可信環境仍可能帶來風險。',
  '單檔及合計上限為 100,000,000 bytes（100 MB），另有頁數、圖像、記憶體和逾時限制；不能保證所有裝置、惡意或複雜 PDF 皆可處理。',
  '新增內容是透明圖層，不能安全永久遮蔽、去識別化或修改 PDF 原始文字；請檢查實際輸出，保留原始檔案，不保證原有表單、簽章、附件或互動內容完整保留。',
  '已驗收 Windows Chrome、iPhone Safari 與 iPad Safari 的既有 0.5.1；Android 尚未實機驗收，iPhone／iPad 未執行實機 100 MB 邊界壓力測試。',
  '如回報問題，請勿提交私人文件、個人資訊或憑證。']],
 versions:['版本紀錄',['1.0.0：V1 功能定稿；完善隱私、安全、使用說明與第三方授權資訊，保留既有本機處理與綠色介面。']],
 guide:['使用說明',[
  '1. 開啟文件：選取 PDF，確認容量，使用縮圖、翻頁、縮放與旋轉預覽。預覽旋轉不會直接改寫原檔。',
  '2. 頁面管理：加入 PDF，可重排、旋轉、複製、刪除、插入 PDF 或 A4 空白頁，並合併、分割、擷取；確認實際輸出後再下載，多份分割可打包 ZIP。',
  '3. 內容編輯：加入文字、PNG/JPEG 圖片、螢光筆、手繪或圖形，移動、縮放、排序、刪除、復原／重做。新增圖層不能用於安全遮蔽原始資料。',
  '4. PDF 與圖片互轉：PDF 可轉 PNG/JPEG；將 PNG/JPEG/靜態 WebP 轉 PDF 時可設定頁面尺寸及順序。動畫 WebP 不支援，極大圖片會縮小；檢查頁面再下載。',
  '5. 壓縮：結構整理保留原有文字；影像壓縮可能降低畫質且失去可選取文字及互動內容。壓縮結果不保證更小。',
  '6. 浮水印及頁碼：設定文字／圖片、透明度、位置及起始頁碼，輸出後逐頁檢查，並非防複製或防竄改功能。',
  '7. ZIP 僅提供生成與下載，不讀取外部 ZIP。完成後請清除工作區或重新載入；下載檔由你管理。容量、記憶體或逾時問題請分批處理，不要反覆強制執行。']],
 licenses:['授權資訊',['Copyright © 2026 Eric Yang. All rights reserved. PDF Tool Box 原創專案程式碼保留著作權；網站可免費正常使用，未授予一般開放原始碼授權。依法及依 GitHub 平台條款享有的權利不受影響。','第三方元件與資源依各自授權：PDF.js 6.2.108（Apache-2.0）、pdf-lib 1.17.1（MIT）、JSZip 3.10.2（MIT 選項，僅 ZIP 建立）及其依賴；Fabric 已移除。完整各別聲明、pako Zlib 與 pdf-lib 內嵌 Apache 聲明見下方索引。']]
};
function openInfo(which){
 const [title,paras]=info[which];$('dialog-heading').textContent=title;$('dialog-body').replaceChildren();
 if(which==='privacy'){
  const list=document.createElement('ol');
  for(const t of paras){const item=document.createElement('li');item.textContent=t;list.append(item);}
  $('dialog-body').append(list);
 }else{
  for(const t of paras){const p=document.createElement('p');p.textContent=t;$('dialog-body').append(p);}
 }
 if(which==='licenses'){
  for(const [path,label] of [
   ['./copyright.txt','專案著作權聲明'],['./vendor/licenses/NOTICE.txt','完整第三方授權與聲明索引'],
   ['./vendor/licenses/pdfjs/LICENSE','PDF.js 授權全文'],['./vendor/licenses/pdf-lib/LICENSE.md','pdf-lib 授權全文'],
   ['./vendor/licenses/jszip/LICENSE.markdown','JSZip 授權全文'],
   ['./vendor/licenses/pako/ZLIB-NOTICE.txt','pako Zlib 聲明'],['./vendor/licenses/pdf-lib/BUNDLED-APACHE-NOTICE.txt','pdf-lib 內嵌 Apache 聲明'],
   ['./vendor/licenses/pdf-lib/APACHE-LICENSE.txt','Apache 2.0 授權全文']
  ]){const a=document.createElement('a');a.href=path;a.textContent=label;a.target='_blank';a.rel='noopener noreferrer';const p=document.createElement('p');p.append(a);$('dialog-body').append(p);}
 }
 $('info-dialog').showModal();$('info-dialog').scrollTop=0;
}
for(const [id,type] of [['privacy','privacy'],['licenses','licenses'],['versions','versions'],['guide','guide']])$(id).addEventListener('click',()=>openInfo(type));
$('dialog-close').addEventListener('click',()=>$('info-dialog').close());
const purgeWorkspace=()=>{++navEpoch;void manager.hide();void editor.hide();void documentTools.hide();++docEpoch;++selectEpoch;selecting=false;files=[];ui.input.value='';void closeDocument();updateFiles();progress('尚無文件');status('');};
window.addEventListener('pagehide',purgeWorkspace);
window.addEventListener('pdf-toolbox-security-block',purgeWorkspace);
window.addEventListener('pageshow',e=>{if(e.persisted){void manager.hide();void editor.hide();void documentTools.hide();void clearAll(true);}});
// Initial state includes no document and no persisted settings.
updateFiles();
