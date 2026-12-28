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
function showWork(){ui.home.hidden=true;ui.work.hidden=false;}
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
 if(goHome){ui.work.hidden=true;ui.home.hidden=false;}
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
$('home').addEventListener('click',()=>{++navEpoch;void manager.hide();void editor.hide();void documentTools.hide();void clearAll(true);});
async function openManager(useCurrent=false){
 const token=++navEpoch,originals=useCurrent?files.map(e=>e.file):[];
 await Promise.all([clearAll(true),editor.hide(),documentTools.hide()]);if(token!==navEpoch)return;ui.home.hidden=true;ui.work.hidden=true;manager.open(originals);
}
$('manager-card').addEventListener('click',()=>void openManager());
$('to-manager').addEventListener('click',()=>void openManager(true));
async function openEditor(f=null){
 const token=++navEpoch;await Promise.all([clearAll(true),manager.hide(),editor.hide(),documentTools.hide()]);if(token!==navEpoch)return;ui.home.hidden=true;ui.work.hidden=true;editor.open(f);
}
$('editor-card').addEventListener('click',()=>void openEditor());
$('to-editor').addEventListener('click',()=>void openEditor(current?.file||null));
manager.setEditHandler(f=>void openEditor(f));
async function openDocumentTools(mode){
 const token=++navEpoch;await Promise.all([clearAll(true),manager.hide(),editor.hide(),documentTools.hide()]);if(token!==navEpoch)return;ui.home.hidden=true;ui.work.hidden=true;documentTools.open(mode);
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
 privacy:['隱私與安全',['此版本只使用本機選取的檔案，沒有上傳 API、追蹤或帳號。','PDF 內容、檔名、預覽及工作資料不寫入 LocalStorage、IndexedDB 或 Service Worker Cache。清除檔案、回首頁或離開網頁後，工作資源將被釋放。','網站託管服務仍可能處理連線資訊，例如 IP。瀏覽器或作業系統底層暫存並不受網站完全控制，無法保證鑑識等級抹除。','這是開發預覽；不建議使用敏感或病患個資文件。正式隱私驗收尚未完成。']],
 versions:['版本紀錄',['0.5.1：E8 階段介面調整。放大開啟文件區及工具名稱，隱私與安全改為編號條列。','0.5.0：E 階段整合與安全驗收候選。加強安全環境檢查、背景任務的時間限制與隔離發布準備。','0.4.0：D 階段開發候選。新增 PDF／圖片互轉、壓縮、浮水印、頁碼、ZIP 打包。','0.3.0：C 階段開發候選。新增文字、圖片、螢光筆、手繪與圖形、復原重做及編輯輸出。','0.2.0：B 階段頁面管理。']],
 licenses:['開源授權',['本階段實際載入 PDF.js 6.2.108（Apache-2.0）及 pdf-lib 1.17.1（MIT）與其依賴授權。','C、D 使用瀏覽器原生 Canvas API；D 新增 JSZip 3.10.2（MIT 選項），僅供本機 ZIP 建立。Fabric.js 尚未載入。']]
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
 if(which==='licenses'){const a=document.createElement('a');a.href='./vendor/licenses/pdfjs/LICENSE';a.textContent='查看 PDF.js 授權全文';a.target='_blank';a.rel='noopener noreferrer';$('dialog-body').append(a);const b=document.createElement('a');b.href='./vendor/licenses/pdf-lib/LICENSE.md';b.textContent='查看 pdf-lib 授權全文';b.target='_blank';b.rel='noopener noreferrer';const p=document.createElement('p');p.append(b);$('dialog-body').append(p);const z=document.createElement('a');z.href='./vendor/licenses/jszip/LICENSE.markdown';z.target='_blank';z.rel='noopener noreferrer';z.textContent='查看 JSZip 授權全文';const q=document.createElement('p');q.append(z);$('dialog-body').append(q);}
 $('info-dialog').showModal();
}
for(const [id,type] of [['privacy','privacy'],['privacy-top','privacy'],['licenses','licenses'],['versions','versions']])$(id).addEventListener('click',()=>openInfo(type));
$('dialog-close').addEventListener('click',()=>$('info-dialog').close());
const purgeWorkspace=()=>{++navEpoch;void manager.hide();void editor.hide();void documentTools.hide();++docEpoch;++selectEpoch;selecting=false;files=[];ui.input.value='';void closeDocument();updateFiles();progress('尚無文件');status('');};
window.addEventListener('pagehide',purgeWorkspace);
window.addEventListener('pdf-toolbox-security-block',purgeWorkspace);
window.addEventListener('pageshow',e=>{if(e.persisted){void manager.hide();void editor.hide();void documentTools.hide();void clearAll(true);}});
// Initial state includes no document and no persisted settings.
updateFiles();
