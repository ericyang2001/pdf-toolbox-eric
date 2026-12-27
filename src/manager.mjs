import {MAX_BYTES,MAX_PAGES,formatSize,validateFiles} from './file-policy.mjs';
import {appendPages,deletePages,rotatePages,duplicatePages,insertBlank,insertSources,movePage,makeGroups,rotation} from './page-plan.mjs';
import {startPdf,validateDocument,preparePage} from './pdf-engine.mjs';
import {startZip} from './zip-client.mjs';
const $=id=>document.getElementById(id);
const panel=$('manager-panel'),input=$('mgr-input'),grid=$('mgr-page-grid');
const PAGE_WINDOW=8;
let sources=[],plan=[],selected=new Set(),outputs=[],seq=0,windowStart=0,epoch=0,job=null,busy=false,dragId=null;
let thumbEpoch=0,thumbChain=Promise.resolve(),thumbLoad=null,thumbRender=null;
let previewEpoch=0,previewChain=Promise.resolve(),previewLoad=null,previewRender=null,previewIndex=-1,previewPage=1;
const urls=new Map();let onEditOutput=null,zipTask=null,zipBlob=null;
const nextId=()=>++seq;
const message=(text='',error=false)=>{$('mgr-status').textContent=text;$('mgr-status').classList.toggle('error',error);};
const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
const button=(label,cls,action)=>{const b=make('button',cls,label);b.type='button';b.addEventListener('click',action);return b;};
const sourceFor=id=>sources.find(s=>s.id===id);
const lastSelected=()=>plan.filter(p=>selected.has(p.id)).at(-1)?.id??null;
function cancelTask(task){try{task?.cancel();}catch{}}
function destroy(task){if(task)void task.destroy().catch(()=>{});}
function stopThumbnails(){thumbEpoch++;cancelTask(thumbRender);destroy(thumbLoad);return thumbChain;}
function stopPreview(){previewEpoch++;cancelTask(previewRender);destroy(previewLoad);$('mgr-preview-canvas').width=0;$('mgr-preview-canvas').height=0;return previewChain;}
function releaseUrls(){for(const [url,timer] of urls){clearTimeout(timer);URL.revokeObjectURL(url);}urls.clear();}
function invalidateOutputs(){
 void stopPreview();zipTask?.cancel();zipTask=null;zipBlob=null;outputs=[];$('mgr-zip-actions').hidden=true;$('mgr-zip-download').hidden=true;previewIndex=-1;previewPage=1;releaseUrls();$('mgr-results').replaceChildren();$('mgr-preview-panel').hidden=true;$('mgr-out-count').textContent='尚未輸出';
}
function setBusy(value){busy=value;$('mgr-progress-row').hidden=!value;if(!value)$('mgr-progress').value=0;updateControls();}
function updateControls(){
 const has=plan.length>0,sel=selected.size>0;
 $('mgr-zip-actions').hidden=outputs.length<2;$('mgr-zip').disabled=busy||outputs.length<2;$('mgr-zip-download').hidden=!zipBlob;$('mgr-zip-download').disabled=busy;
 for(const id of ['mgr-add','mgr-blank','mgr-select-all','mgr-deselect','mgr-cw','mgr-ccw','mgr-duplicate','mgr-delete','mgr-generate','mgr-insert-after','mgr-landscape','mgr-split'])$(id).disabled=busy;
 input.disabled=busy;
 $('mgr-select-all').disabled=busy||!has;$('mgr-deselect').disabled=busy||!sel;
 for(const id of ['mgr-cw','mgr-ccw','mgr-duplicate','mgr-delete'])$(id).disabled=busy||!sel;
 $('mgr-generate').disabled=busy||!has;$('mgr-blank').disabled=busy||plan.length>=MAX_PAGES;
 $('mgr-duplicate').disabled=busy||!sel||plan.length+selected.size>MAX_PAGES;
 $('mgr-prev-window').disabled=windowStart===0||busy;$('mgr-next-window').disabled=windowStart+PAGE_WINDOW>=plan.length||busy;
 for(const e of panel.querySelectorAll('input[name=mgr-mode], .page-checkbox, .page-move button,.source-remove'))e.disabled=busy||e.dataset.edge==='true';
 $('mgr-count').textContent=plan.length+' 頁 · 已選 '+selected.size+' 頁';
 $('mgr-window').textContent=has?(windowStart+1)+'–'+Math.min(windowStart+PAGE_WINDOW,plan.length)+' / '+plan.length+' 頁':'0 頁';
 $('mgr-empty').hidden=has;
 for(const card of grid.querySelectorAll('.manager-page')){
  card.classList.toggle('selected',selected.has(Number(card.dataset.id)));
  const check=card.querySelector('.page-checkbox');check.checked=selected.has(Number(card.dataset.id));
  card.draggable=!busy;
 }
}
function paintSources(){
 const total=sources.reduce((n,s)=>n+s.file.size,0);
 $('mgr-capacity').textContent=formatSize(total)+' / 100 MB';$('mgr-budget').value=total;
 const list=$('mgr-sources');list.replaceChildren();
 for(const s of sources){
  const li=make('li'),info=make('div','source-info'),name=make('strong','',s.file.name),meta=make('small','',s.pages.length+' 頁 · '+formatSize(s.file.size));
  name.title=s.file.name;info.append(name,meta);
  const remove=button('×','file-remove source-remove',()=>removeSource(s.id));remove.setAttribute('aria-label','移除來源 '+s.file.name);
  li.append(info,remove);list.append(li);
 }
 updateControls();
}
function pruneSelection(){const valid=new Set(plan.map(p=>p.id));selected=new Set([...selected].filter(id=>valid.has(id)));}
function changed(next,info){
 if(busy)return;invalidateOutputs();plan=next;pruneSelection();
 windowStart=Math.max(0,Math.min(windowStart,Math.floor(Math.max(0,plan.length-1)/PAGE_WINDOW)*PAGE_WINDOW));
 renderGrid();paintSources();if(info)message(info);
}
function tryChange(f,info){if(busy)return;try{changed(f(),info);}catch(e){message(e.message,true);}}
function select(id,checked){if(busy)return;if(panel.querySelector('input[name=mgr-mode]:checked').value==='extract')invalidateOutputs();if(checked)selected.add(id);else selected.delete(id);updateControls();}
function removeSource(id){
 if(busy)return;sources=sources.filter(s=>s.id!==id);
 changed(plan.filter(p=>p.blank||p.sourceId!==id),'已移除來源及其工作頁面。');
}
function moveOne(id,target){
 tryChange(()=>movePage(plan,id,target),'頁面順序已更新。');
}
function renderGrid(){
 const waiting=stopThumbnails();const token=thumbEpoch;
 for(const c of grid.querySelectorAll('canvas')){c.width=0;c.height=0;}
 grid.replaceChildren();
 const visible=plan.slice(windowStart,windowStart+PAGE_WINDOW),jobs=[];
 visible.forEach((p,i)=>{
  const order=windowStart+i,card=make('article','manager-page');card.dataset.id=String(p.id);card.draggable=!busy;card.setAttribute('aria-label','工作第 '+(order+1)+' 頁');
  const top=make('div','page-top'),check=make('input','page-checkbox');check.type='checkbox';check.checked=selected.has(p.id);check.setAttribute('aria-label','選取第 '+(order+1)+' 頁');check.addEventListener('change',()=>select(p.id,check.checked));
  top.append(check,make('strong','','第 '+(order+1)+' 頁'));
  const box=make('div','page-thumb'+(p.blank?' blank':''));
  if(p.blank)box.append(make('span','','空白 A4'));
  else{const canvas=make('canvas');canvas.width=0;canvas.height=0;const label=make('span','','縮圖載入中');box.append(canvas,label);jobs.push({p,canvas,label});}
  const s=sourceFor(p.sourceId),name=make('div','page-source',p.blank?'空白頁':s?.file.name||'來源不存在');
  if(s)name.title=s.file.name;
  const meta=make('div','page-meta',(p.blank?'A4':('原第 '+(p.index+1)+' 頁'))+' · '+rotation((p.originalRotation||0)+p.turn)+'°');
  const controls=make('div','page-move');
  const left=button('←','secondary',()=>{if(order>0)moveOne(p.id,plan[order-1].id);});left.setAttribute('aria-label','將第 '+(order+1)+' 頁往前移');left.dataset.edge=String(order===0);
  const right=button('→','secondary',()=>{if(order+1<plan.length)moveOne(p.id,plan[order+1].id);});right.setAttribute('aria-label','將第 '+(order+1)+' 頁往後移');right.dataset.edge=String(order===plan.length-1);
  controls.append(left,right);card.append(top,box,name,meta,controls);
  card.addEventListener('dragstart',e=>{if(busy){e.preventDefault();return;}dragId=p.id;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain','pdf-page');});
  card.addEventListener('dragover',e=>{if(dragId!==null&&!busy){e.preventDefault();e.stopPropagation();card.classList.add('dragover');}});
  card.addEventListener('dragleave',()=>card.classList.remove('dragover'));
  card.addEventListener('drop',e=>{if(dragId===null)return;e.preventDefault();e.stopPropagation();const id=dragId;dragId=null;moveOne(id,p.id);});
  card.addEventListener('dragend',()=>{dragId=null;card.classList.remove('dragover');});
  grid.append(card);
 });
 updateControls();
 thumbChain=(async()=>{
  await waiting.catch(()=>{});if(token!==thumbEpoch||busy)return;
  const bySource=new Map();for(const j of jobs){if(!bySource.has(j.p.sourceId))bySource.set(j.p.sourceId,[]);bySource.get(j.p.sourceId).push(j);}
  for(const [id,items] of bySource){
   if(token!==thumbEpoch)break;let task;
   try{
    const s=sourceFor(id);if(!s)continue;
    const bytes=new Uint8Array(await s.file.arrayBuffer());if(token!==thumbEpoch)break;
    task=startPdf(bytes);thumbLoad=task;const doc=await task.promise;validateDocument(doc);
    for(const j of items){
     if(token!==thumbEpoch)break;
     const page=await doc.getPage(j.p.index+1);if(token!==thumbEpoch)break;
     thumbRender=preparePage(page,j.canvas,{rotation:j.p.turn,fitWidth:105,thumbnail:true});
     await thumbRender.promise;if(token!==thumbEpoch)break;
     j.label.hidden=true;page.cleanup();
    }
   }catch{if(token===thumbEpoch)for(const j of items)if(!j.canvas.width||!j.label.hidden)j.label.textContent='縮圖無法顯示';}
   finally{if(task)try{await task.destroy();}catch{}if(thumbLoad===task)thumbLoad=null;thumbRender=null;}
  }
 })();
}
function runJob(action,src,groups){
 return new Promise((resolve,reject)=>{
  const worker=new Worker(new URL('./page-worker.mjs',import.meta.url),{type:'module'});
  const active={worker,reject,timer:null};job=active;
  const finish=()=>{clearTimeout(active.timer);worker.terminate();if(job===active)job=null;};
  active.timer=setTimeout(()=>{finish();reject(Error('處理時間超過安全限制，請分批處理。'));},120000);
  worker.onmessage=e=>{
   if(job!==active)return;const v=e.data;
   if(v.type==='progress'){const percent=v.total>0?Math.min(100,Math.round(v.done/v.total*100)):0;$('mgr-progress').value=percent;message(v.label+' '+percent+'%');}
   else if(v.type==='error'){finish();reject(Error(v.message));}
   else if(v.type==='result'){finish();resolve(v.data);}
  };
  worker.onerror=()=>{finish();reject(Error('背景處理引擎發生錯誤。'));};
  worker.onmessageerror=()=>{finish();reject(Error('背景處理回應無法解析。'));};
  try{worker.postMessage({action,sources:src,groups});}catch(e){finish();reject(e);}
 });
}
function cancelJob(){if(job){const active=job;job=null;clearTimeout(active.timer);active.worker.terminate();active.reject(new DOMException('Cancelled','AbortError'));}}
async function addFiles(list){
 if(busy||!list.length)return;const token=++epoch;setBusy(true);message('檢查檔案容量及格式…');
 const position=$('mgr-insert-after').checked?lastSelected():null;
 try{
  await validateFiles(sources.map(s=>s.file),list,()=>token===epoch);
  if(token!==epoch)return;
  await stopThumbnails();if(token!==epoch)return;
  const items=list.map(file=>({id:nextId(),file}));
  const result=await runJob('inspect',items);
  if(token!==epoch)return;
  const adds=items.map((s,i)=>({...s,pages:result[i].pages}));
  const newPlan=insertSources(plan,adds,position,nextId);
  // Reject batches atomically: only change sources after all checks succeed.
  invalidateOutputs();sources=[...sources,...adds];plan=newPlan;selected.clear();
  if(position===null)windowStart=Math.floor(Math.max(0,plan.length-adds.reduce((n,s)=>n+s.pages.length,0))/PAGE_WINDOW)*PAGE_WINDOW;
  else windowStart=Math.floor(Math.max(0,plan.findIndex(p=>p.id===position)+1)/PAGE_WINDOW)*PAGE_WINDOW;
  message('已加入 '+adds.length+' 份 PDF，共 '+plan.length+' 個工作頁面。');
 }catch(e){if(token===epoch)message(e.name==='AbortError'?'已取消處理。':String(e.message||'無法加入 PDF。'),e.name!=='AbortError');}
 finally{if(token===epoch){setBusy(false);input.value='';paintSources();renderGrid();}}
}
async function generate(){
 if(busy)return;
 let groups;try{groups=makeGroups(plan,panel.querySelector('input[name=mgr-mode]:checked').value,selected,$('mgr-split').value);}catch(e){message(e.message,true);return;}
 const token=++epoch;invalidateOutputs();setBusy(true);
 try{
  message('準備輸出…');await Promise.all([stopThumbnails(),previewChain]);if(token!==epoch)return;
  const activeSources=sources.map(({id,file})=>({id,file}));
  const result=await runJob('generate',activeSources,groups);if(token!==epoch)return;
  outputs=result.map((r,i)=>({...r,name:result.length===1?'PDF-Tool-Box.pdf':'PDF-Tool-Box-'+String(i+1).padStart(2,'0')+'.pdf'}));
  message('已產生 '+outputs.length+' 份 PDF，請確認輸出預覽。');
  paintResults();void showPreview(0,1);
 }catch(e){if(token===epoch)message(e.name==='AbortError'?'已取消輸出。':String(e.message||'輸出失敗。'),e.name!=='AbortError');}
 finally{if(token===epoch){setBusy(false);if(!outputs.length)renderGrid();}}
}
function paintResults(){
 $('mgr-out-count').textContent=outputs.length+' 份 PDF · '+formatSize(outputs.reduce((n,o)=>n+o.bytes.byteLength,0));
 const list=$('mgr-results');list.replaceChildren();
 outputs.forEach((out,i)=>{
  const row=make('div','result-row'),info=make('div');info.append(make('strong','',out.name),make('small','',out.pages+' 頁 · '+formatSize(out.bytes.byteLength)));
  const preview=button('預覽','secondary',()=>void showPreview(i,1));preview.setAttribute('aria-label','預覽輸出 '+(i+1));
  const download=button('下載','primary',()=>downloadResult(i));download.setAttribute('aria-label','下載輸出 '+(i+1));const edit=button('編輯','secondary',()=>{const o=outputs[i];if(o&&onEditOutput)onEditOutput(new File([o.bytes],o.name,{type:'application/pdf'}));});edit.setAttribute('aria-label','編輯輸出 '+(i+1));row.append(info,preview,edit,download);list.append(row);
 });
}
function downloadResult(index){
 const out=outputs[index];if(!out)return;
 const url=URL.createObjectURL(new Blob([out.bytes],{type:'application/pdf'})),a=make('a');
 a.href=url;a.download=out.name;document.body.append(a);a.click();a.remove();
 const timer=setTimeout(()=>{URL.revokeObjectURL(url);urls.delete(url);},30000);urls.set(url,timer);
}
async function showPreview(index,page){
 const out=outputs[index];if(!out)return;
 const waiting=stopPreview();const token=previewEpoch;
 previewIndex=index;previewPage=Math.max(1,Math.min(out.pages,page));$('mgr-preview-panel').hidden=false;
 $('mgr-preview-title').textContent=out.name;$('mgr-preview-page').textContent=previewPage+' / '+out.pages;
 $('mgr-preview-prev').disabled=previewPage===1;$('mgr-preview-next').disabled=previewPage===out.pages;
 $('mgr-preview-status').textContent='載入實際輸出 PDF…';
 previewChain=(async()=>{
  await waiting.catch(()=>{});await thumbChain.catch(()=>{});if(token!==previewEpoch)return;
  let task;
  try{
   // PDF.js transfers its buffer into a worker; keep the actual downloadable bytes intact.
   task=startPdf(out.bytes.slice());previewLoad=task;const doc=await task.promise;
   if(token!==previewEpoch)return;validateDocument(doc);if(doc.numPages!==out.pages)throw Error('輸出頁數不一致。');
   const p=await doc.getPage(previewPage);if(token!==previewEpoch)return;
   previewRender=preparePage(p,$('mgr-preview-canvas'),{fitWidth:Math.max(160,$('mgr-preview-area').clientWidth-32)});
   await previewRender.promise;if(token===previewEpoch){$('mgr-preview-status').textContent='實際輸出第 '+previewPage+' / '+doc.numPages+' 頁';p.cleanup();}
  }catch(e){if(token===previewEpoch)$('mgr-preview-status').textContent='預覽失敗，請重新產生並檢查文件。';}
  finally{if(task)try{await task.destroy();}catch{}if(previewLoad===task)previewLoad=null;previewRender=null;}
 })();
 return previewChain;
}
async function clear(){
 ++epoch;cancelJob();void stopThumbnails();invalidateOutputs();
 sources=[];plan=[];selected=new Set();windowStart=0;dragId=null;input.value='';$('mgr-split').value='';
 setBusy(false);paintSources();renderGrid();message('已清除工作頁面、來源檔案及輸出。');
 await Promise.all([thumbChain,previewChain]).catch(()=>{});
}
function open(initialFiles=[]){
 panel.hidden=false;paintSources();renderGrid();if(initialFiles.length)void addFiles(initialFiles);
}
$('mgr-add').addEventListener('click',()=>input.click());
input.addEventListener('change',()=>{const list=Array.from(input.files);input.value='';void addFiles(list);});
$('mgr-drop').addEventListener('dragover',e=>{if(!busy){e.preventDefault();$('mgr-drop').classList.add('dragover');}});
$('mgr-drop').addEventListener('dragleave',()=>$('mgr-drop').classList.remove('dragover'));
$('mgr-drop').addEventListener('drop',e=>{e.preventDefault();$('mgr-drop').classList.remove('dragover');if(!busy)void addFiles(Array.from(e.dataTransfer.files));});
$('mgr-clear').addEventListener('click',()=>void clear());
$('mgr-cancel').addEventListener('click',()=>{++epoch;cancelJob();zipTask?.cancel();zipTask=null;setBusy(false);message('已取消處理，未完成的結果已捨棄。');paintSources();renderGrid();});
$('mgr-select-all').addEventListener('click',()=>{if(panel.querySelector('input[name=mgr-mode]:checked').value==='extract')invalidateOutputs();selected=new Set(plan.map(p=>p.id));updateControls();});
$('mgr-deselect').addEventListener('click',()=>{if(panel.querySelector('input[name=mgr-mode]:checked').value==='extract')invalidateOutputs();selected.clear();updateControls();});
$('mgr-delete').addEventListener('click',()=>tryChange(()=>deletePages(plan,selected),'已刪除選取頁面，原始檔案不受影響。'));
$('mgr-cw').addEventListener('click',()=>tryChange(()=>rotatePages(plan,selected,90),'已向右旋轉選取頁面。'));
$('mgr-ccw').addEventListener('click',()=>tryChange(()=>rotatePages(plan,selected,-90),'已向左旋轉選取頁面。'));
$('mgr-duplicate').addEventListener('click',()=>tryChange(()=>duplicatePages(plan,selected,nextId),'已複製選取頁面。'));
$('mgr-blank').addEventListener('click',()=>tryChange(()=>insertBlank(plan,lastSelected(),nextId,$('mgr-landscape').checked),'已插入空白頁。'));
$('mgr-prev-window').addEventListener('click',()=>{windowStart=Math.max(0,windowStart-PAGE_WINDOW);renderGrid();});
$('mgr-next-window').addEventListener('click',()=>{windowStart+=PAGE_WINDOW;renderGrid();});
for(const radio of panel.querySelectorAll('input[name=mgr-mode]'))radio.addEventListener('change',()=>{invalidateOutputs();$('mgr-split-field').hidden=panel.querySelector('input[name=mgr-mode]:checked').value!=='split';});
$('mgr-split').addEventListener('input',()=>invalidateOutputs());
$('mgr-generate').addEventListener('click',()=>void generate());
$('mgr-preview-prev').addEventListener('click',()=>void showPreview(previewIndex,previewPage-1));
$('mgr-preview-next').addEventListener('click',()=>void showPreview(previewIndex,previewPage+1));
async function makeZip(){
 if(busy||outputs.length<2)return;const token=++epoch;setBusy(true);zipBlob=null;$('mgr-zip-download').hidden=true;
 try{
  zipTask=startZip(outputs.map(o=>({name:o.name,blob:new Blob([o.bytes],{type:'application/pdf'})})),p=>{$('mgr-progress').value=p;message('ZIP 打包 '+p+'%');});
  const result=await zipTask.promise;if(token!==epoch)return;zipBlob=result;message('ZIP 已建立 · '+formatSize(result.size));
 }catch(e){if(token===epoch)message(e.message,true);}
 finally{if(token===epoch){zipTask=null;setBusy(false);}}
}
$('mgr-zip').addEventListener('click',()=>void makeZip());
$('mgr-zip-download').addEventListener('click',()=>{
 if(!zipBlob)return;const u=URL.createObjectURL(zipBlob),a=make('a');a.href=u;a.download='PDF-Tool-Box-split.zip';document.body.append(a);a.click();a.remove();urls.set(u,setTimeout(()=>{URL.revokeObjectURL(u);urls.delete(u);},30000));
});
export const manager={open,clear,setEditHandler(fn){onEditOutput=fn;},hide:()=>{panel.hidden=true;return clear();}};
