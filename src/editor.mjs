import {formatSize,validateFiles,MAX_BYTES} from './file-policy.mjs';
import {startPdf,validateDocument,preparePage} from './pdf-engine.mjs';
import {MAX_POINTS,MAX_OVERLAY_BYTES,clamp,rectFrom,constrainRect,checkEditMap,checkImageBudget,imageHeader,overlaySize} from './edit-policy.mjs';
import {paint,textFits} from './edit-draw.mjs';
const $=id=>document.getElementById(id),panel=$('editor-panel'),base=$('ed-base'),overlay=$('ed-overlay'),preview=$('ed-output-canvas');
const names={text:'文字',image:'圖片',highlight:'螢光筆',rect:'矩形',ellipse:'橢圓',pen:'手繪'};
const node=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
let file=null,doc=null,metadata=[],pageNo=1,epoch=0,seq=0,loadingTask=null,renderTask=null,previewTask=null,previewRender=null,job=null,busy=false,ready=false;
let map=new Map(),geometry=new Map(),images=new Map(),undo=[],redo=[],selected=null,tool='select',gesture=null,draft=null,output=null,outputPage=1,urls=new Map();
let renderChain=Promise.resolve(),previewChain=Promise.resolve(),cleanupChain=Promise.resolve(),previewEpoch=0;
const objs=()=>map.get(pageNo)||[];
const active=()=>objs().find(o=>o.id===selected);
const status=(s='',error=false)=>{$('ed-status').textContent=s;$('ed-status').classList.toggle('error',error);};
const zero=c=>{c.width=0;c.height=0;};
function cancelTask(t){try{t?.cancel();}catch{}}
function destroy(t){if(t)void t.destroy().catch(()=>{});}
function revoke(){for(const [u,t] of urls){clearTimeout(t);URL.revokeObjectURL(u);}urls.clear();}
function stopOutput(){
 ++previewEpoch;cancelTask(previewRender);destroy(previewTask);zero(preview);
}
function invalidateOutput(){
 stopOutput();output=null;revoke();$('ed-output').hidden=true;$('ed-output-status').textContent='';
}
function clearGesture(){const g=gesture;gesture=null;draft=null;try{if(g&&overlay.hasPointerCapture?.(g.pointerId))overlay.releasePointerCapture(g.pointerId);}catch{}}
function setBusy(v){busy=v;$('ed-cancel').hidden=!v;update();}
function update(){
 $('ed-name').textContent=file?.name||'尚未選取 PDF';$('ed-name').title=file?.name||'';
 const used=(file?.size||0)+[...images.values()].reduce((n,i)=>n+i.bytes,0);
 $('ed-capacity').textContent=formatSize(used)+' / 100 MB';$('ed-budget').value=used;
 $('ed-page-no').value=pageNo;$('ed-page-no').max=metadata.length||1;$('ed-page-count').textContent='/ '+(metadata.length||'—');
 const enabled=!!doc&&ready&&!busy;
 $('ed-prev').disabled=!enabled||pageNo<=1;$('ed-next').disabled=!enabled||pageNo>=metadata.length;$('ed-page-no').disabled=!enabled;
 $('ed-add-pdf').disabled=busy;$('ed-file').disabled=busy;$('ed-image-file').disabled=!enabled;
 for(const e of panel.querySelectorAll('[data-edit-tool], [data-editor-control]'))e.disabled=!enabled;
 $('ed-undo').disabled=!enabled||!undo.length;$('ed-redo').disabled=!enabled||!redo.length;
 $('ed-generate').disabled=!enabled||map.size===0;
 $('ed-stage').hidden=!ready;$('ed-empty').hidden=ready;
 $('ed-count').textContent=objs().length+' 個物件 · '+map.size+' 頁已編輯';
 for(const e of panel.querySelectorAll('[data-edit-tool]'))e.setAttribute('aria-pressed',String(e.dataset.editTool===tool));
 const o=active();$('ed-properties').hidden=!o;
 if(o){
  $('ed-object-type').textContent=names[o.kind];$('ed-object-text-field').hidden=o.kind!=='text';$('ed-object-text').value=o.text??'';
  $('ed-object-color').value=o.color;$('ed-object-color').disabled=o.kind==='image'||!enabled;
  $('ed-object-opacity').value=Math.round(o.opacity*100);$('ed-object-size-field').hidden=!['text','pen','rect','ellipse'].includes(o.kind);$('ed-object-size').value=o.size;
  for(const [id,key] of [['ed-x','x'],['ed-y','y'],['ed-w','w'],['ed-h','h']])$(id).value=Math.round(o[key]*1000)/10;
 }
 const list=$('ed-objects');list.replaceChildren();
 for(const obj of objs()){
  const b=node('button','edit-object'+(obj.id===selected?' chosen':''),names[obj.kind]+(obj.kind==='text'?' · '+obj.text.slice(0,25):''));b.type='button';b.disabled=!enabled;b.setAttribute('aria-pressed',String(obj.id===selected));b.addEventListener('click',()=>{selected=obj.id;tool='select';$('ed-tool-hint').textContent='拖曳物件移動、拖曳右下角縮放，或由右側欄位調整。';draw();update();});list.append(b);
 }
}
function draw(){
 if(!ready)return;
 const previewObjs=gesture?.mode==='change'?objs().map(o=>o.id===selected?draft||o:o):objs();
 paint(overlay,previewObjs,images,{selected:tool==='select'?selected:null,draft:gesture?.mode==='new'?draft:null});
}
function applyArray(page,arr,record=true){
 const next=new Map(map);if(arr.length)next.set(page,arr);else next.delete(page);
 checkEditMap(next);
 if(record){undo.push({page,before:map.get(page)||[],after:arr});if(undo.length>30)undo.shift();redo=[];}
 map=next;invalidateOutput();if(!active())selected=null;draw();update();
}
function modify(id,props){
 const arr=objs().map(o=>o.id===id?{...o,...props}:o);applyArray(pageNo,arr);
}
function selectTool(t){
 if(!ready||busy)return;tool=t;if(t!=='select')selected=null;if(t==='highlight')$('ed-color').value='#facc15';
 const hints={select:'點選物件後可拖曳、調整右下角大小，或用右側欄位操作。',text:'輸入文字後點頁面放置，或按「新增文字」。',highlight:'在頁面上拖曳生成半透明螢光筆標註。',rect:'拖曳建立矩形邊框。',ellipse:'拖曳建立橢圓邊框。',pen:'在頁面上直接手繪。'};
 $('ed-tool-hint').textContent=hints[t]||'';draw();update();
}
function template(kind,r,extra={}){
 return {id:++seq,kind,...constrainRect(r),color:$('ed-color').value,opacity:kind==='highlight'?0.35:1,size:clamp(Number($('ed-size').value)||30,5,100),...extra};
}
function add(o){
 try{applyArray(pageNo,[...objs(),o]);selected=o.id;tool='select';$('ed-tool-hint').textContent='拖曳物件移動、拖曳右下角縮放，或由右側欄位調整。';draw();update();status('已新增'+names[o.kind]+'，可選取調整位置與大小。');}catch(e){status(e.message,true);}
}
function addText(x=.12,y=.15){
 const t=$('ed-text').value.trim();if(!t){status('請先輸入要新增的文字。',true);return;}
 add(template('text',{x,y,w:.66,h:.18},{text:t}));
}
function point(e){
 const r=overlay.getBoundingClientRect();
 return {x:clamp((e.clientX-r.left)/r.width,0,1),y:clamp((e.clientY-r.top)/r.height,0,1)};
}
function hit(p,o,pad=0){return p.x>=o.x-pad&&p.x<=o.x+o.w+pad&&p.y>=o.y-pad&&p.y<=o.y+o.h+pad;}
function penObject(g){
 const ps=g.points,a={x:Math.min(...ps.map(p=>p.x)),y:Math.min(...ps.map(p=>p.y))},b={x:Math.max(...ps.map(p=>p.x)),y:Math.max(...ps.map(p=>p.y))};
 const r=constrainRect(rectFrom(a,b));
 return {...g.object,...r,points:ps.map(p=>({x:clamp((p.x-r.x)/r.w,0,1),y:clamp((p.y-r.y)/r.h,0,1)}))};
}
overlay.addEventListener('pointerdown',e=>{
 if(busy||!ready||gesture||e.button!==0)return;
 e.preventDefault();const p=point(e);
 if(tool==='text'){addText(p.x,p.y);return;}
 if(tool==='select'){
  let o=active(),resize=false;
  if(o){const r=overlay.getBoundingClientRect();resize=Math.abs(p.x-o.x-o.w)*r.width<=15&&Math.abs(p.y-o.y-o.h)*r.height<=15;}
  if(!resize)o=objs().slice().reverse().find(x=>hit(p,x,.006));
  selected=o?.id??null;draw();update();if(!o)return;
  gesture={mode:'change',pointerId:e.pointerId,start:p,object:o,resize};draft=o;
 }else{
  const o=template(tool,{x:p.x,y:p.y,w:.005,h:.005});gesture={mode:'new',pointerId:e.pointerId,start:p,object:o,points:[p]};draft=null;
 }
 overlay.setPointerCapture(e.pointerId);
});
overlay.addEventListener('pointermove',e=>{
 const g=gesture;if(!g||g.pointerId!==e.pointerId)return;e.preventDefault();const p=point(e);
 if(g.mode==='change'){
  const o=g.object,dx=p.x-g.start.x,dy=p.y-g.start.y;
  draft={...o,...(g.resize?{w:clamp(o.w+dx,.005,1-o.x),h:clamp(o.h+dy,.005,1-o.y)}:{x:clamp(o.x+dx,0,1-o.w),y:clamp(o.y+dy,0,1-o.h)})};
 }else if(g.object.kind==='pen'){
  if(g.points.length<MAX_POINTS)g.points.push(p);if(g.points.length>1)draft=penObject(g);
 }else draft={...g.object,...constrainRect(rectFrom(g.start,p))};
 draw();
});
overlay.addEventListener('pointerup',e=>{
 const g=gesture;if(!g||g.pointerId!==e.pointerId)return;const o=draft;gesture=null;draft=null;
 try{overlay.releasePointerCapture(e.pointerId);}catch{}
 if(o){if(g.mode==='new'){if(g.object.kind==='pen'||o.w>.006||o.h>.006)add(o);}else try{if(o!==g.object)modify(o.id,o);}catch(err){status(err.message,true);}}
 draw();update();
});
overlay.addEventListener('pointercancel',()=>{clearGesture();draw();});
function cancelWorker(){if(job){const a=job;job=null;clearTimeout(a.timer);a.worker.terminate();a.reject(new DOMException('Cancelled','AbortError'));}}
function run(action,payload,transfer=[]){
 return new Promise((resolve,reject)=>{
  const worker=new Worker(new URL('./edit-worker.mjs',import.meta.url),{type:'module'}),a={worker,reject,timer:null};job=a;
  const finish=()=>{clearTimeout(a.timer);worker.terminate();if(job===a)job=null;};
  a.timer=setTimeout(()=>{finish();reject(Error('背景處理超時，請分批處理。'));},120000);
  worker.onmessage=e=>{if(job!==a)return;const v=e.data;if(v.type==='progress'){status(v.label+' '+Math.min(100,Math.round(v.done/(v.total||1)*100))+'%');}else if(v.type==='result'){finish();resolve(v.data);}else if(v.type==='error'){finish();reject(Error(v.message));}};
  worker.onerror=worker.onmessageerror=()=>{finish();reject(Error('背景處理引擎發生錯誤。'));};
  try{worker.postMessage({action,...payload},transfer);}catch(e){finish();reject(e);}
 });
}
async function closeSource(){
 ready=false;clearGesture();cancelTask(renderTask);const t=loadingTask;loadingTask=null;doc=null;zero(base);zero(overlay);
 cleanupChain=cleanupChain.catch(()=>{}).then(async()=>{await renderChain.catch(()=>{});if(t)try{await t.destroy();}catch{}});
 // Abort loading immediately; waiting for render completion before destruction can hang a pending getPage call.
 destroy(t);await cleanupChain;
}
async function clear(){
 ++epoch;cancelWorker();invalidateOutput();const wait=closeSource();
 file=null;metadata=[];map=new Map();geometry.clear();undo=[];redo=[];selected=null;pageNo=1;tool='select';seq=0;
 for(const i of images.values())i.bitmap.close?.();images.clear();
 $('ed-file').value='';$('ed-image-file').value='';$('ed-text').value='';$('ed-object-text').value='';
 $('ed-color').value='#149568';$('ed-size').value='30';$('ed-tool-hint').textContent='選擇工具開始編輯。';
 setBusy(false);status('已清除來源文件、圖片、編輯及輸出。');await Promise.allSettled([wait,previewChain]);
}
async function renderPage(n){
 const token=epoch,activeDoc=doc;ready=false;clearGesture();selected=null;pageNo=n;update();cancelTask(renderTask);
 const previous=renderChain;
 renderChain=(async()=>{
  await previous.catch(()=>{});if(token!==epoch||activeDoc!==doc)return;
  zero(base);zero(overlay);
  try{
   const page=await activeDoc.getPage(n);if(token!==epoch||activeDoc!==doc)return;
   const view=page.getViewport({scale:1});
   geometry.set(n,{view:Array.from(page.view),rotation:page.rotate,width:view.width,height:view.height});
   renderTask=preparePage(page,base,{fitWidth:Math.max(160,$('ed-viewer-area').clientWidth-28)});
   await renderTask.promise;if(token!==epoch||activeDoc!==doc)return;
   overlay.width=base.width;overlay.height=base.height;ready=true;page.cleanup();renderTask=null;draw();status('第 '+n+' / '+metadata.length+' 頁 · 可新增編輯物件。');
  }catch(e){if(token===epoch){ready=false;zero(base);zero(overlay);status('無法安全渲染此頁面，請清除文件或返回預覽。',true);}}
  finally{if(token===epoch)update();}
 })();
 return renderChain;
}
async function loadFile(f){
 if(busy||!f)return;
 const clearing=clear(),clearToken=epoch;await clearing;if(clearToken!==epoch||panel.hidden)return;const token=++epoch;setBusy(true);status('檢查本機 PDF…');
 try{
  await validateFiles([],[f],()=>token===epoch);if(token!==epoch)return;
  const info=await run('inspect',{file:f});if(token!==epoch)return;
  const bytes=new Uint8Array(await f.arrayBuffer());if(token!==epoch)return;
  loadingTask=startPdf(bytes);const result=await loadingTask.promise;
  if(token!==epoch)return;validateDocument(result);if(result.numPages!==info.length)throw Error('文件頁數不一致，已停止處理。');
  doc=result;metadata=info;file=f;await renderPage(1);
 }catch(e){if(token===epoch){await closeSource();if(token===epoch){file=null;metadata=[];status(String(e.message||'無法開啟 PDF。'),true);}}}
 finally{if(token===epoch)setBusy(false);}
}
async function imageFile(f){
 if(!ready||busy||!f)return;const token=epoch,target=pageNo;setBusy(true);status('檢查本機圖片…');
 let bitmap=null;
 try{
  checkImageBudget(file.size,[...images.values()],f);
  const bytes=new Uint8Array(await f.arrayBuffer());if(token!==epoch)return;
  const d=imageHeader(bytes);checkImageBudget(file.size,[...images.values()],f,d);
  bitmap=await createImageBitmap(new Blob([bytes],{type:d.type}));if(token!==epoch)return;
  if(bitmap.width*bitmap.height!==d.width*d.height)throw Error('圖片解碼後尺寸不符。');
  const id=++seq,im={id,bitmap,bytes:f.size,pixels:bitmap.width*bitmap.height};images.set(id,im);bitmap=null;
  const g=geometry.get(target),ratio=(im.bitmap.width/im.bitmap.height)/(g.width/g.height),w=Math.min(.5,.4*ratio),h=w/ratio;
  const obj=template('image',{x:.12,y:.15,w,h},{imageId:id});
  try{applyArray(target,[...objs(),obj]);selected=obj.id;tool='select';status('圖片已加入，可調整位置與大小。');}
  catch(e){images.delete(id);im.bitmap.close?.();throw e;}
 }catch(e){if(token===epoch)status(String(e.message||'無法載入圖片。'),true);}
 finally{bitmap?.close?.();if(token===epoch){setBusy(false);draw();}}
}
function go(n){
 if(!doc||busy||!ready)return;n=clamp(Math.trunc(Number(n)||1),1,metadata.length);if(n===pageNo){update();return;}void renderPage(n);
}
async function history(direction){
 if(busy||!ready)return;
 const from=direction==='undo'?undo:redo,to=direction==='undo'?redo:undo,entry=from.pop();if(!entry)return;
 to.push(entry);applyArray(entry.page,direction==='undo'?entry.before:entry.after,false);if(pageNo!==entry.page)await renderPage(entry.page);selected=null;draw();update();status(direction==='undo'?'已復原。':'已重做。');
}
function canvasBlob(c){return new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error('無法建立輸出圖層。')),'image/png'));}
async function generate(){
 if(busy||!ready||!map.size)return;
 const token=++epoch;invalidateOutput();setBusy(true);const layers=[];let total=0;status('建立新增編輯圖層…');
 try{
  checkEditMap(map);
  for(const [page,objects] of [...map].sort((a,b)=>a[0]-b[0])){
   if(token!==epoch)return;const g=geometry.get(page);if(!g)throw Error('缺少頁面幾何資料。');
   const size=overlaySize(g.width,g.height),c=document.createElement('canvas');c.width=size.width;c.height=size.height;
   try{
    if(objects.some(o=>o.kind==='text'&&!textFits(c.getContext('2d'),o,c.width,c.height)))throw Error('第 '+page+' 頁有文字超出文字框，請放大文字框或縮小字體。');
    paint(c,objects,images);const blob=await canvasBlob(c);if(token!==epoch)return;
    total+=blob.size;if(total>MAX_OVERLAY_BYTES)throw Error('編輯圖層超過 60 MB，請分批處理。');
    const bytes=new Uint8Array(await blob.arrayBuffer());if(token!==epoch)return;
    layers.push({page,bytes,view:g.view,rotation:g.rotation});
   }finally{zero(c);}
  }
  const result=await run('generate',{file,overlays:layers},layers.map(l=>l.bytes.buffer));if(token!==epoch)return;
  output=result;outputPage=pageNo;$('ed-output').hidden=false;$('ed-output-meta').textContent=result.pages+' 頁 · '+formatSize(result.bytes.byteLength);status('已產生編輯後 PDF，請核對實際輸出預覽。');
  void showOutput(outputPage);
 }catch(e){if(token===epoch)status(String(e.message||'輸出失敗。'),true);}
 finally{if(token===epoch)setBusy(false);}
}
async function showOutput(n){
 if(!output)return;stopOutput();const token=previewEpoch,out=output,previous=previewChain;outputPage=clamp(n,1,out.pages);
 $('ed-output-page').textContent=outputPage+' / '+out.pages;$('ed-output-prev').disabled=outputPage===1;$('ed-output-next').disabled=outputPage===out.pages;
 $('ed-output-status').textContent='載入實際輸出 PDF…';
 previewChain=(async()=>{
  await previous.catch(()=>{});if(token!==previewEpoch||out!==output)return;let t;
  try{
   t=startPdf(out.bytes.slice());previewTask=t;const d=await t.promise;validateDocument(d);if(d.numPages!==out.pages)throw Error();
   const page=await d.getPage(outputPage);if(token!==previewEpoch)return;
   previewRender=preparePage(page,preview,{fitWidth:Math.max(160,$('ed-output-area').clientWidth-28)});
   await previewRender.promise;if(token===previewEpoch){$('ed-output-status').textContent='實際輸出第 '+outputPage+' / '+d.numPages+' 頁';page.cleanup();}
  }catch{if(token===previewEpoch)$('ed-output-status').textContent='預覽失敗，請勿使用未核對的結果。';}
  finally{if(t)try{await t.destroy();}catch{}if(previewTask===t)previewTask=null;previewRender=null;}
 })();return previewChain;
}
function download(){
 if(!output)return;const u=URL.createObjectURL(new Blob([output.bytes],{type:'application/pdf'})),a=node('a');a.href=u;a.download='PDF-Tool-Box-edited.pdf';document.body.append(a);a.click();a.remove();
 urls.set(u,setTimeout(()=>{URL.revokeObjectURL(u);urls.delete(u);},30000));
}
function cancel(){
 if(!busy)return;++epoch;cancelWorker();invalidateOutput();clearGesture();
 // If initial load is pending, discard it completely; if editing/exporting, retain completed objects.
 if(!file||!doc||!ready){void clear();status('已取消載入。');}
 else{setBusy(false);status('已取消處理，既有編輯保留。');draw();}
}
$('ed-add-pdf').addEventListener('click',()=>$('ed-file').click());
$('ed-file').addEventListener('change',()=>{const f=$('ed-file').files[0];$('ed-file').value='';void loadFile(f);});
$('ed-image').addEventListener('click',()=>$('ed-image-file').click());
$('ed-image-file').addEventListener('change',()=>{const f=$('ed-image-file').files[0];$('ed-image-file').value='';void imageFile(f);});
for(const b of panel.querySelectorAll('[data-edit-tool]'))b.addEventListener('click',()=>selectTool(b.dataset.editTool));
$('ed-add-text').addEventListener('click',()=>addText());
$('ed-prev').addEventListener('click',()=>go(pageNo-1));$('ed-next').addEventListener('click',()=>go(pageNo+1));$('ed-page-no').addEventListener('change',()=>go($('ed-page-no').value));
$('ed-undo').addEventListener('click',()=>void history('undo'));$('ed-redo').addEventListener('click',()=>void history('redo'));
$('ed-delete').addEventListener('click',()=>{if(active()&&!busy){applyArray(pageNo,objs().filter(o=>o.id!==selected));selected=null;draw();update();status('已刪除選取物件。');}});
$('ed-front').addEventListener('click',()=>{const o=active();if(o&&!busy)applyArray(pageNo,[...objs().filter(x=>x.id!==o.id),o]);});
$('ed-back').addEventListener('click',()=>{const o=active();if(o&&!busy)applyArray(pageNo,[o,...objs().filter(x=>x.id!==o.id)]);});
$('ed-apply').addEventListener('click',()=>{
 const o=active();if(!o||busy)return;
 const r={x:Number($('ed-x').value)/100,y:Number($('ed-y').value)/100,w:Number($('ed-w').value)/100,h:Number($('ed-h').value)/100};
 if(!Object.values(r).every(Number.isFinite)){status('位置或尺寸無效。',true);return;}
 try{modify(o.id,{...constrainRect(r),color:$('ed-object-color').value,opacity:clamp(Number($('ed-object-opacity').value)/100,.05,1),size:clamp(Number($('ed-object-size').value),5,100),...(o.kind==='text'?{text:$('ed-object-text').value.trim()}: {})});status('已套用物件調整。');}
 catch(e){status(e.message,true);}
});
$('ed-generate').addEventListener('click',()=>void generate());$('ed-download').addEventListener('click',download);
$('ed-output-prev').addEventListener('click',()=>void showOutput(outputPage-1));$('ed-output-next').addEventListener('click',()=>void showOutput(outputPage+1));
$('ed-clear').addEventListener('click',()=>void clear());$('ed-cancel').addEventListener('click',cancel);
overlay.addEventListener('keydown',e=>{
 const o=active();if(!o||busy||!ready)return;const dx=(e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0)*(e.shiftKey?.025:.005),dy=(e.key==='ArrowDown'?1:e.key==='ArrowUp'?-1:0)*(e.shiftKey?.025:.005);
 if(dx||dy){e.preventDefault();modify(o.id,{x:clamp(o.x+dx,0,1-o.w),y:clamp(o.y+dy,0,1-o.h)});}
 if(e.key==='Delete'){e.preventDefault();$('ed-delete').click();}
});
export const editor={open(f=null){panel.hidden=false;update();if(f)void loadFile(f);},hide(){panel.hidden=true;return clear();}};
