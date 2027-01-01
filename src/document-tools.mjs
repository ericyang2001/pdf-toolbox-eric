import {MAX_BYTES,formatSize,validateFiles} from './file-policy.mjs';
import {startPdf,validateDocument,preparePage,prepareRasterPage} from './pdf-engine.mjs';
import {MAX_IMAGE_BYTES,MAX_OVERLAY_BYTES,overlaySize,imageHeader} from './edit-policy.mjs';
import {pageRange,imageInputBudget,photoInputHeader,photoDecodeInput,photoBitmapMatches,photoOrientation,IMAGE_LIMITS,rasterSize,imageCanvasSize,validateStamp,sizeComparison} from './document-policy.mjs';
import {withDeadline} from './task-deadline.mjs';
import {paintStamp} from './stamp-draw.mjs';
import {startZip} from './zip-client.mjs';
const $=id=>document.getElementById(id),panel=$('doc-tools-panel');
const titles={'pdf-images':'PDF 轉圖片','images-pdf':'圖片轉 PDF',compress:'PDF 壓縮',stamp:'浮水印與頁碼'};
const node=(tag,cls,t)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(t!==undefined)e.textContent=t;return e;};
const button=(t,cls,fn)=>{const e=node('button',cls,t);e.type='button';e.addEventListener('click',fn);return e;};
let mode='pdf-images',source=null,metadata=[],photos=[],markFile=null,epoch=0,busy=false,workerJob=null,zipJob=null,zipBlob=null,outputs=[];
let activeLoad=null,activeRender=null,activeChain=Promise.resolve();
let previewLoad=null,previewRender=null,previewChain=Promise.resolve(),previewEpoch=0,previewIndex=-1,previewPage=1,previewUrl=null;
const downloads=new Map();
const status=(msg='',error=false)=>{$('dt-status').textContent=msg;$('dt-status').classList.toggle('error',error);};
const zero=c=>{c.width=0;c.height=0;};
const alive=token=>{if(token!==epoch)throw new DOMException('Cancelled','AbortError');};
function destroy(task){if(task)void task.destroy().catch(()=>{});}
function cancelRender(task){try{task?.cancel();}catch{}}
function closeActive(){cancelRender(activeRender);destroy(activeLoad);return activeChain;}
function stopPreview(){
 ++previewEpoch;cancelRender(previewRender);destroy(previewLoad);zero($('dt-preview-canvas'));
 if(previewUrl){URL.revokeObjectURL(previewUrl);previewUrl=null;}
 $('dt-preview-image').removeAttribute('src');return previewChain;
}
function releaseDownloads(){for(const [u,t] of downloads){clearTimeout(t);URL.revokeObjectURL(u);}downloads.clear();}
function invalidate(){
 stopPreview();zipJob?.cancel();zipJob=null;zipBlob=null;outputs=[];previewIndex=-1;previewPage=1;releaseDownloads();
 $('dt-results').replaceChildren();$('dt-output').hidden=true;$('dt-zip-download').hidden=true;$('dt-summary').textContent='尚未輸出';
 $('dt-preview-panel').hidden=true;
}
function setBusy(v){busy=v;$('dt-cancel').hidden=!v;update();}
function used(){return (source?.size||0)+photos.reduce((n,f)=>n+f.size,0)+(markFile?.size||0);}
function update(){
 $('dt-title').textContent=titles[mode];$('dt-capacity').textContent=formatSize(used())+' / 100 MB';$('dt-budget').value=used();
 $('dt-add').textContent=mode==='images-pdf'?'新增圖片':'選擇／更換 PDF';$('dt-pdf').disabled=busy;$('dt-images').disabled=busy;
 $('dt-add').disabled=busy;
 for(const b of panel.querySelectorAll('[data-dt-mode]')){b.disabled=busy;b.setAttribute('aria-pressed',String(b.dataset.dtMode===mode));}
 for(const p of panel.querySelectorAll('[data-dt-options]'))p.hidden=p.dataset.dtOptions!==mode;
 for(const e of panel.querySelectorAll('[data-dt-setting]'))e.disabled=busy;
 $('dt-generate').disabled=busy||(mode==='images-pdf'?!photos.length:!source);
 $('dt-generate').textContent=mode==='pdf-images'?'轉換圖片':mode==='compress'?'開始壓縮':'產生 PDF';
 $('dt-quality-compress').disabled=busy||$('dt-compress-mode').value!=='raster';$('dt-raster-warning').hidden=$('dt-compress-mode').value!=='raster';
 $('dt-watermark-options').hidden=!$('dt-mark').checked;$('dt-number-options').hidden=!$('dt-number').checked;
 $('dt-mark-text-wrap').hidden=$('dt-mark-type').value!=='text';$('dt-mark-image-wrap').hidden=$('dt-mark-type').value!=='image';
 $('dt-mark-name').textContent=markFile?markFile.name+' · '+formatSize(markFile.size):'尚未選取圖片';
 $('dt-zip-actions').hidden=outputs.length<2;$('dt-zip').disabled=busy||outputs.length<2;$('dt-zip-download').hidden=!zipBlob;$('dt-zip-download').disabled=busy;
 const list=$('dt-source-list');list.replaceChildren();
 if(source){const a=node('li'),info=node('div','dt-file-info');info.append(node('strong','',source.name),node('small','',metadata.length+' 頁 · '+formatSize(source.size)));a.append(info);list.append(a);}
 for(const [i,f] of photos.entries()){
  const li=node('li'),info=node('div','dt-file-info');info.append(node('strong','',(i+1)+'. '+f.name),node('small','',formatSize(f.size)));
  const up=button('↑','secondary',()=>movePhoto(i,-1)),down=button('↓','secondary',()=>movePhoto(i,1)),remove=button('×','danger',()=>{if(!busy){photos=photos.filter((_,j)=>i!==j);invalidate();update();}});
  up.setAttribute('aria-label','第 '+(i+1)+' 張往前');down.setAttribute('aria-label','第 '+(i+1)+' 張往後');remove.setAttribute('aria-label','移除圖片 '+(i+1));
  up.disabled=busy||i===0;down.disabled=busy||i===photos.length-1;remove.disabled=busy;
  li.append(info,up,down,remove);list.append(li);
 }
}
function movePhoto(i,step){if(busy||i+step<0||i+step>=photos.length)return;const a=photos.slice();[a[i],a[i+step]]=[a[i+step],a[i]];photos=a;invalidate();update();}
function cancelWorker(){if(workerJob){const a=workerJob;workerJob=null;clearTimeout(a.timer);a.worker.terminate();a.reject(new DOMException('Cancelled','AbortError'));}}
function runWorker(action,payload,transfer=[]){
 return new Promise((resolve,reject)=>{
  const worker=new Worker(new URL('./document-worker.mjs',import.meta.url),{type:'module'}),a={worker,reject,timer:null};workerJob=a;
  const finish=()=>{clearTimeout(a.timer);worker.terminate();if(workerJob===a)workerJob=null;};
  a.timer=setTimeout(()=>{finish();reject(Error('背景處理超時，請分批處理。'));},120000);
  worker.onmessage=e=>{if(workerJob!==a)return;const v=e.data;if(v.type==='progress')status(v.label+' '+Math.round(v.done/(v.total||1)*100)+'%');else if(v.type==='result'){finish();resolve(v.data);}else if(v.type==='error'){finish();reject(Error(v.message));}};
  worker.onerror=worker.onmessageerror=()=>{finish();reject(Error('背景引擎發生錯誤。'));};
  try{worker.postMessage({action,...payload},transfer);}catch(e){finish();reject(e);}
 });
}
async function clear(){
 ++epoch;cancelWorker();const wait=closeActive();invalidate();source=null;metadata=[];photos=[];markFile=null;
 $('dt-pdf').value='';$('dt-images').value='';$('dt-mark-image').value='';$('dt-raster-ack').checked=false;$('dt-image-range').value='';$('dt-stamp-range').value='';$('dt-mark-text').value='';
 setBusy(false);status('已清除檔案及輸出。');await Promise.allSettled([wait,previewChain]);
}
async function switchMode(m){
 if(busy||!titles[m]||mode===m)return;mode=m;await clear();update();status('請選擇本機檔案。');
}
async function loadPdf(f){
 if(busy||!f)return;const token=++epoch;setBusy(true);status('檢查本機 PDF…');
 try{
  // Validate the PDF + existing optional watermark before any full parse/read.
  await validateFiles(markFile?[markFile]:[],[f],()=>token===epoch);alive(token);
  const data=await runWorker('inspect',{file:f});alive(token);invalidate();source=f;metadata=data;status('已載入 '+data.length+' 頁。');
 }catch(e){if(token===epoch)status(e.message,true);}
 finally{if(token===epoch)setBusy(false);}
}
async function loadPhotos(list){
 if(busy||!list.length)return;const token=++epoch;setBusy(true);status('檢查本機圖片…');
 try{
  imageInputBudget(photos,list);
  for(const f of list){const bytes=new Uint8Array(await f.arrayBuffer());alive(token);photoInputHeader(bytes);}
  invalidate();photos=[...photos,...list];status('已加入 '+list.length+' 張圖片。');
 }catch(e){if(token===epoch)status(e.message,true);}
 finally{if(token===epoch)setBusy(false);}
}
async function loadMark(f){
 if(busy||!f)return;const token=++epoch;setBusy(true);status('檢查浮水印圖片…');
 try{
  if(!Number.isSafeInteger(f.size)||f.size<=0||f.size>MAX_IMAGE_BYTES)throw Error('單張圖片最多 10 MB。');
  if(f.size+(source?.size||0)>MAX_BYTES)throw Error('PDF 與圖片合計超過 100 MB。');
  imageHeader(new Uint8Array(await f.arrayBuffer()));alive(token);invalidate();markFile=f;status('浮水印圖片已加入。');
 }catch(e){if(token===epoch)status(e.message,true);}
 finally{if(token===epoch)setBusy(false);}
}
function toBlob(c,type='image/png',quality=.9){return new Promise((resolve,reject)=>c.toBlob(b=>b&&b.type===type?resolve(b):reject(Error('無法建立輸出圖片。')),type,quality));}
async function bitmapFrom(file,token,photo=false){
 const bytes=new Uint8Array(await file.arrayBuffer());alive(token);
 let meta,blob;
 if(photo)({meta,blob}=photoDecodeInput(bytes));
 else{meta=imageHeader(bytes);blob=new Blob([bytes],{type:meta.type});}
 let bitmap;
 if(meta.type==='image/webp'){
  let expired=false;
  const decode=createImageBitmap(blob).then(b=>{if(expired){b.close?.();throw Error('WebP 圖片解碼逾時。');}return b;},
   ()=>{throw Error('WebP 圖片無法解碼，請確認檔案完整或先轉成 PNG。');});
  bitmap=await withDeadline(decode,()=>{expired=true;},{message:'WebP 圖片解碼逾時，請分批處理或先轉成 PNG。'});
 }else bitmap=await createImageBitmap(blob);
 try{alive(token);if(!photoBitmapMatches(meta,bitmap.width,bitmap.height))throw Error('圖片解碼後尺寸不符。');
  return {bitmap,type:meta.type==='image/webp'?'image/png':meta.type,orientation:meta.orientation??1}; // normalize before PDF worker
 }catch(e){bitmap.close?.();throw e;}
}
async function withPdf(file,token,callback){
 const previous=activeChain;
 const task=(async()=>{
  await previous.catch(()=>{});alive(token);
  let t;try{
   const bytes=new Uint8Array(await file.arrayBuffer());alive(token);t=startPdf(bytes);activeLoad=t;const doc=await t.promise;alive(token);validateDocument(doc);
   if(doc.numPages!==metadata.length)throw Error('文件頁數不一致，已停止處理。');
   return await callback(doc);
  }finally{
   if(t)try{await t.destroy();}catch{}if(activeLoad===t)activeLoad=null;activeRender=null;
  }
 })();activeChain=task.then(()=>{},()=>{});return task;
}
function addSize(current,bytes,limit=MAX_BYTES){const next=current+bytes;if(next>limit)throw Error('輸出合計超過容量限制，請分批處理。');return next;}
function pdfOut(r,name){return {name,blob:new Blob([r.bytes],{type:'application/pdf'}),pages:r.pages};}
async function toImages(token,asPdf=false){
 const preset=asPdf?$('dt-quality-compress').value:$('dt-image-quality').value,type=asPdf||$('dt-image-format').value==='jpeg'?'image/jpeg':'image/png';
 const selected=pageRange(asPdf?'':$('dt-image-range').value,metadata.length,asPdf?100:50),items=[];let total=0;
 await runWorker('inspectRaster',{file:source});alive(token);
 await withPdf(source,token,async doc=>{
  for(const [i,n] of selected.entries()){
   alive(token);status('處理第 '+(i+1)+' / '+selected.length+' 頁…');
   const p=await doc.getPage(n);alive(token);const v=p.getViewport({scale:1}),size=rasterSize(v.width,v.height,preset),c=document.createElement('canvas');
   try{
    activeRender=prepareRasterPage(p,c,size);await activeRender.promise;alive(token);
    const blob=await toBlob(c,type,IMAGE_LIMITS[preset].quality);alive(token);total=addSize(total,blob.size);
    if(asPdf){const bytes=new Uint8Array(await blob.arrayBuffer());alive(token);items.push({bytes,width:v.width,height:v.height});}
    else items.push({name:'PDF-Tool-Box-page-'+String(n).padStart(4,'0')+(type==='image/png'?'.png':'.jpg'),blob,pixels:size.width+' × '+size.height});
   }finally{zero(c);activeRender=null;p.cleanup();}
  }
 });
 if(!asPdf)return items;
 const r=await runWorker('images',{items,mode:'raster'},items.map(i=>i.bytes.buffer));alive(token);return [pdfOut(r,'PDF-Tool-Box-compressed.pdf')];
}
async function imagesPdf(token){
 const items=[];let total=0;
 for(const [i,f] of photos.entries()){
  alive(token);status('處理第 '+(i+1)+' / '+photos.length+' 張圖片…');
  const {bitmap,type,orientation}=await bitmapFrom(f,token,true);const c=document.createElement('canvas');
  try{
   const size=imageCanvasSize(bitmap.width,bitmap.height),layout=photoOrientation(size.width,size.height,orientation);
   c.width=layout.width;c.height=layout.height;const ctx=c.getContext('2d',{alpha:type==='image/png'});
   if(type==='image/jpeg'){ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);}
   ctx.setTransform(...layout.matrix);ctx.drawImage(bitmap,0,0,size.width,size.height);
   const blob=await toBlob(c,type,.94);alive(token);total=addSize(total,blob.size);const bytes=new Uint8Array(await blob.arrayBuffer());alive(token);items.push({bytes});
  }finally{bitmap.close?.();zero(c);}
 }
 const r=await runWorker('images',{items,mode:$('dt-paper').value},items.map(i=>i.bytes.buffer));alive(token);return [pdfOut(r,'PDF-Tool-Box-images.pdf')];
}
function stampOptions(){return validateStamp({mark:$('dt-mark').checked,number:$('dt-number').checked,markType:$('dt-mark-type').value,markPosition:$('dt-mark-position').value,opacity:Number($('dt-opacity').value)/100,color:$('dt-mark-color').value,text:$('dt-mark-text').value.trim(),start:Number($('dt-number-start').value),numberPosition:$('dt-number-position').value,numberStyle:$('dt-number-style').value});}
async function stamp(token){
 const o=stampOptions(),pages=pageRange($('dt-stamp-range').value,metadata.length,100),overlays=[];let total=0,bitmap=null;
 if(o.mark&&o.markType==='image'){if(!markFile)throw Error('請選擇浮水印圖片。');bitmap=(await bitmapFrom(markFile,token)).bitmap;}
 try{
  await withPdf(source,token,async doc=>{
   for(const [i,n] of pages.entries()){
    alive(token);status('建立第 '+(i+1)+' / '+pages.length+' 頁浮水印／頁碼…');
    const p=await doc.getPage(n);alive(token);const v=p.getViewport({scale:1}),size=overlaySize(v.width,v.height),c=document.createElement('canvas');
    c.width=size.width;c.height=size.height;
    try{paintStamp(c,o,bitmap,o.start+i,o.start+pages.length-1);const blob=await toBlob(c);alive(token);total=addSize(total,blob.size,MAX_OVERLAY_BYTES);const bytes=new Uint8Array(await blob.arrayBuffer());alive(token);overlays.push({page:n,view:Array.from(p.view),rotation:p.rotate,bytes});}
    finally{zero(c);p.cleanup();}
   }
  });
  const r=await runWorker('stamp',{file:source,overlays},overlays.map(o=>o.bytes.buffer));alive(token);return [pdfOut(r,'PDF-Tool-Box-stamped.pdf')];
 }finally{bitmap?.close?.();}
}
async function generate(){
 if(busy||(mode==='images-pdf'?!photos.length:!source))return;
 if(mode==='compress'&&$('dt-compress-mode').value==='raster'&&!$('dt-raster-ack').checked){status('請先確認影像壓縮會失去原始文字搜尋及選取能力。',true);return;}
 const token=++epoch;invalidate();setBusy(true);
 try{
  await Promise.allSettled([previewChain,activeChain]);alive(token);let result;
  if(mode==='pdf-images')result=await toImages(token);
  else if(mode==='images-pdf')result=await imagesPdf(token);
  else if(mode==='stamp')result=await stamp(token);
  else if($('dt-compress-mode').value==='raster')result=await toImages(token,true);
  else{const r=await runWorker('optimize',{file:source});alive(token);result=[pdfOut(r,'PDF-Tool-Box-optimized.pdf')];}
  alive(token);let total=0;for(const r of result)total=addSize(total,r.blob.size);
  outputs=result;paintResults();
  if(mode==='compress'){
   const compare=sizeComparison(source.size,total),sign=compare.smaller?'減少 '+compare.percent.toFixed(1)+'%':total===source.size?'容量相同':'增加 '+(-compare.percent).toFixed(1)+'%（此檔案未能縮小）';
   $('dt-summary').textContent=formatSize(source.size)+' → '+formatSize(total)+' · '+sign;
   status(compare.smaller?'已縮小檔案，請核對輸出品質。':'未達縮小效果，建議保留原始檔案。');
  }else status('已產生 '+outputs.length+' 份輸出，請核對實際結果。');
  void showPreview(0,1);
 }catch(e){if(token===epoch){invalidate();status(e.message,true);}}
 finally{if(token===epoch)setBusy(false);}
}
function paintResults(){
 $('dt-output').hidden=false;$('dt-summary').textContent=outputs.length+' 份輸出 · '+formatSize(outputs.reduce((n,o)=>n+o.blob.size,0));
 const list=$('dt-results');list.replaceChildren();
 for(const [i,o] of outputs.entries()){
  const row=node('div','dt-result-row'),info=node('div');info.append(node('strong','',o.name),node('small','',formatSize(o.blob.size)+(o.pages?' · '+o.pages+' 頁':o.pixels?' · '+o.pixels+' px':'')));
  const pv=button('預覽','secondary',()=>void showPreview(i,1)),dl=button('下載','primary',()=>download(o.blob,o.name));
  pv.setAttribute('aria-label','工具預覽輸出 '+(i+1));dl.setAttribute('aria-label','工具下載輸出 '+(i+1));
  row.append(info,pv,dl);list.append(row);
 }
 update();
}
function download(blob,name){
 if(!blob)return;const u=URL.createObjectURL(blob),a=node('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();downloads.set(u,setTimeout(()=>{URL.revokeObjectURL(u);downloads.delete(u);},30000));
}
async function showPreview(i,n){
 if(!outputs[i])return;const waiting=stopPreview(),token=previewEpoch,o=outputs[i];
 previewIndex=i;previewPage=Math.max(1,Math.min(o.pages||1,n));$('dt-preview-panel').hidden=false;$('dt-preview-name').textContent=o.name;
 $('dt-preview-page').textContent=o.pages?previewPage+' / '+o.pages:'';$('dt-preview-prev').disabled=previewPage===1;$('dt-preview-next').disabled=!o.pages||previewPage===o.pages;
 $('dt-preview-area').classList.toggle('pdf-output-fit',!!o.pages);$('dt-preview-nav').hidden=!o.pages;$('dt-preview-canvas').hidden=!o.pages;$('dt-preview-image').hidden=!!o.pages;$('dt-preview-status').textContent='載入實際輸出…';
 previewChain=(async()=>{
  await waiting.catch(()=>{});if(token!==previewEpoch)return;
  if(!o.pages){
   previewUrl=URL.createObjectURL(o.blob);const img=$('dt-preview-image');img.src=previewUrl;
   try{await img.decode();if(token===previewEpoch)$('dt-preview-status').textContent='實際輸出圖片 · '+o.pixels+' px';}catch{if(token===previewEpoch)$('dt-preview-status').textContent='圖片預覽失敗。';}return;
  }
  let t;try{
   const bytes=new Uint8Array(await o.blob.arrayBuffer());if(token!==previewEpoch)return;t=startPdf(bytes);previewLoad=t;const d=await t.promise;validateDocument(d);if(d.numPages!==o.pages)throw Error();
   const p=await d.getPage(previewPage);if(token!==previewEpoch)return;
   previewRender=preparePage(p,$('dt-preview-canvas'),{fitWidth:Math.max(160,$('dt-preview-area').clientWidth-28)});await previewRender.promise;
   if(token===previewEpoch){$('dt-preview-status').textContent='實際輸出第 '+previewPage+' / '+d.numPages+' 頁';p.cleanup();}
  }catch{if(token===previewEpoch)$('dt-preview-status').textContent='預覽失敗，請勿使用未核對的結果。';}
  finally{if(t)try{await t.destroy();}catch{}if(previewLoad===t)previewLoad=null;previewRender=null;}
 })();return previewChain;
}
async function makeZip(){
 if(busy||outputs.length<2)return;const token=++epoch;setBusy(true);zipBlob=null;$('dt-zip-download').hidden=true;
 try{
  zipJob=startZip(outputs.map(o=>({name:o.name,blob:o.blob})),p=>status('ZIP 打包 '+p+'%'));
  const result=await zipJob.promise;alive(token);zipBlob=result;status('ZIP 已完成 · '+formatSize(zipBlob.size)+'，可下載。');
 }catch(e){if(token===epoch)status(e.message,true);}
 finally{if(token===epoch){zipJob=null;setBusy(false);}}
}
function cancel(){
 if(!busy)return;++epoch;cancelWorker();closeActive();zipJob?.cancel();zipJob=null;setBusy(false);status('已取消，未完成的輸出不會保留。');
}
$('dt-add').addEventListener('click',()=>$(mode==='images-pdf'?'dt-images':'dt-pdf').click());
$('dt-pdf').addEventListener('change',()=>{const f=$('dt-pdf').files[0];$('dt-pdf').value='';void loadPdf(f);});
$('dt-images').addEventListener('change',()=>{const f=Array.from($('dt-images').files);$('dt-images').value='';void loadPhotos(f);});
$('dt-mark-image-button').addEventListener('click',()=>$('dt-mark-image').click());
$('dt-mark-image').addEventListener('change',()=>{const f=$('dt-mark-image').files[0];$('dt-mark-image').value='';void loadMark(f);});
$('dt-mark-image-remove').addEventListener('click',()=>{if(!busy){markFile=null;invalidate();update();}});
for(const b of panel.querySelectorAll('[data-dt-mode]'))b.addEventListener('click',()=>void switchMode(b.dataset.dtMode));
for(const e of panel.querySelectorAll('[data-dt-setting]'))if(e.tagName!=='BUTTON')e.addEventListener('change',()=>{if(busy)return;if(e.id==='dt-compress-mode')$('dt-raster-ack').checked=false;invalidate();update();});
$('dt-clear').addEventListener('click',()=>void clear());$('dt-cancel').addEventListener('click',cancel);$('dt-generate').addEventListener('click',()=>void generate());$('dt-preview-prev').addEventListener('click',()=>void showPreview(previewIndex,previewPage-1));$('dt-preview-next').addEventListener('click',()=>void showPreview(previewIndex,previewPage+1));
$('dt-zip').addEventListener('click',()=>void makeZip());$('dt-zip-download').addEventListener('click',()=>download(zipBlob,'PDF-Tool-Box-images.zip'));
export const documentTools={open(m='pdf-images'){mode=titles[m]?m:'pdf-images';panel.hidden=false;update();status('請選擇本機檔案。');},hide(){panel.hidden=true;return clear();}};
