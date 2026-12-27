import {withDeadline} from './task-deadline.mjs';
import * as pdfjs from './vendor/pdfjs/pdf.min.mjs';
import {MAX_PAGES,PIXEL_BUDGET,IMAGE_PIXELS,canvasScale} from './file-policy.mjs';
// Only the display API is included. Never load the viewer, scripting sandbox,
// PDF annotations layer, links, attachments, forms or embedded actions.
const base=new URL('./vendor/pdfjs/',import.meta.url);
pdfjs.GlobalWorkerOptions.workerSrc=new URL('pdf.worker.min.mjs',base).href;
export function startPdf(bytes){
 if(!(bytes instanceof Uint8Array))throw new TypeError('Only local PDF bytes accepted');
 const task=pdfjs.getDocument({
  data:bytes, isEvalSupported:false, enableScripting:false, enableXfa:false,
  cMapUrl:new URL('cmaps/',base).href,cMapPacked:true,
  standardFontDataUrl:new URL('standard_fonts/',base).href,
  wasmUrl:new URL('wasm/',base).href,iccUrl:new URL('iccs/',base).href,
  maxImageSize:IMAGE_PIXELS,canvasMaxAreaInBytes:PIXEL_BUDGET*4,
  useWorkerFetch:true,disableAutoFetch:true,disableRange:true,disableStream:true,
  stopAtErrors:true,verbosity:0,
 });
 task.onPassword=()=>{void task.destroy().catch(()=>{});};
 const stop=()=>task.destroy();
 const promise=withDeadline(task.promise,stop);
 return {promise,destroy:stop,set onPassword(fn){task.onPassword=fn;},set onProgress(fn){task.onProgress=fn;}};
}
function boundedRender(task){
 const cancel=()=>task.cancel();
 return {promise:withDeadline(task.promise,cancel),cancel};
}
export function validateDocument(doc){
 if(!Number.isSafeInteger(doc.numPages)||doc.numPages<1||doc.numPages>MAX_PAGES)throw Error('此文件超過 1,000 頁的預覽安全限制，或頁數無效。');
}
export function preparePage(page,canvas,{zoom=1,rotation=0,fitWidth=700,thumbnail=false}={}){
 const angle=(page.rotate+rotation+360)%360;
 const v=page.getViewport({scale:1,rotation:angle});
 const requested=Math.min(5,Math.max(.01,fitWidth/v.width*zoom));
 const size=canvasScale(v.width,v.height,requested,thumbnail?40_000:PIXEL_BUDGET,thumbnail?220:4096);
 const viewport=page.getViewport({scale:size.scale,rotation:angle});
 canvas.width=size.width;canvas.height=size.height;
 const context=canvas.getContext('2d',{alpha:false});
 if(!context)throw Error('瀏覽器無法建立預覽畫布。');
 return boundedRender(page.render({canvas,canvasContext:context,viewport,annotationMode:pdfjs.AnnotationMode.DISABLE,background:'#ffffff'}));
}

// For conversion tasks, render actual displayed page at bounded raster resolution.
export function prepareRasterPage(page,canvas,size){
 const v=page.getViewport({scale:size.scale});
 canvas.width=size.width;canvas.height=size.height;const ctx=canvas.getContext('2d',{alpha:false});
 if(!ctx)throw Error('瀏覽器無法建立預覽畫布。');
 return boundedRender(page.render({canvas,canvasContext:ctx,viewport:v,annotationMode:pdfjs.AnnotationMode.DISABLE,background:'#ffffff'}));
}
