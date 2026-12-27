import {MAX_BYTES,MAX_PAGES,canvasScale,checkBudget} from './file-policy.mjs';
import {MAX_OUTPUTS,A4} from './page-plan.mjs';
import {MAX_IMAGE_BYTES,imageHeader} from './edit-policy.mjs';
export const MAX_RASTER_PAGES=100,MAX_RASTER_PIXELS=5_000_000,MAX_RASTER_EDGE=3000,MAX_IMAGE_INPUTS=50;
export const IMAGE_LIMITS=Object.freeze({low:{edge:1200,quality:.6},medium:{edge:1800,quality:.8},high:{edge:2400,quality:.92}});
export function pageRange(spec,count,limit=MAX_RASTER_PAGES){
 if(!Number.isSafeInteger(count)||count<1||count>MAX_PAGES)throw Error('PDF 頁數超出安全限制。');
 const input=String(spec).trim();const result=new Set();
 if(!input){if(count>limit)throw Error('本工具一次最多處理 '+limit+' 頁，請指定頁碼範圍。');return Array.from({length:count},(_,i)=>i+1);}
 for(const part of input.split(/[,，]/)){
  const m=part.trim().match(/^(\d+)(?:\s*[-–]\s*(\d+))?$/);
  if(!m)throw Error('頁碼格式無效，例如 1-3,5。');
  const a=Number(m[1]),b=Number(m[2]??m[1]);
  if(!Number.isSafeInteger(a)||!Number.isSafeInteger(b)||a<1||b<a||b>count)throw Error('頁碼超出文件範圍。');
  for(let i=a;i<=b;i++){if(result.has(i))throw Error('頁碼範圍不得重疊。');result.add(i);if(result.size>limit)throw Error('本工具一次最多處理 '+limit+' 頁。');}
 }
 return [...result].sort((a,b)=>a-b);
}
export function imageInputBudget(existing,incoming){
 const all=[...existing,...incoming];checkBudget([],all);
 if(all.length>MAX_IMAGE_INPUTS)throw Error('最多 50 張圖片。');
 if(all.some(f=>f.size>MAX_IMAGE_BYTES))throw Error('單張圖片最多 10 MB。');
}
export function rasterSize(w,h,preset){
 const p=IMAGE_LIMITS[preset];if(!p)throw Error('畫質設定無效。');
 return canvasScale(w,h,Math.min(5,p.edge/Math.max(w,h)),MAX_RASTER_PIXELS,MAX_RASTER_EDGE);
}
export function imageCanvasSize(w,h){
 return canvasScale(w,h,1,MAX_RASTER_PIXELS,MAX_RASTER_EDGE);
}
export function photoLayout(w,h,mode){
 if(![w,h].every(x=>Number.isFinite(x)&&x>0))throw Error('圖片尺寸無效。');
 if(mode==='ratio'){const scale=Math.min(.75,14400/Math.max(w,h));return {width:w*scale,height:h*scale,x:0,y:0,drawWidth:w*scale,drawHeight:h*scale};}
 if(mode!=='a4')throw Error('頁面比例設定無效。');
 const width=w>h?A4.height:A4.width,height=w>h?A4.width:A4.height;
 const s=Math.min((width-48)/w,(height-48)/h),drawWidth=w*s,drawHeight=h*s;
 return {width,height,x:(width-drawWidth)/2,y:(height-drawHeight)/2,drawWidth,drawHeight};
}
export function rasterPage(item){
 if(!item?.bytes||!(item.bytes instanceof Uint8Array))throw Error('圖片資料無效。');
 const meta=imageHeader(item.bytes);
 if(meta.width*meta.height>MAX_RASTER_PIXELS||Math.max(meta.width,meta.height)>MAX_RASTER_EDGE)throw Error('輸出圖片像素超出安全限制。');
 return meta;
}
export function checkRasterImages(items,limit=MAX_RASTER_PAGES){
 if(!Array.isArray(items)||!items.length||items.length>limit)throw Error('輸出頁數超出安全限制。');
 let total=0;for(const i of items){rasterPage(i);total+=i.bytes.byteLength;if(total>MAX_BYTES)throw Error('輸出圖檔合計超過 100 MB，請分批處理。');}return total;
}
export function validateStamp(options){
 const o=options;
 if(!o||!o.mark&&!o.number)throw Error('請至少選擇浮水印或頁碼。');
 if(o.mark){
  if(!['text','image'].includes(o.markType)||!['center','diagonal'].includes(o.markPosition)||!Number.isFinite(o.opacity)||o.opacity<.05||o.opacity>.8||!/^#[0-9a-f]{6}$/i.test(o.color))throw Error('浮水印設定無效。');
  if(o.markType==='text'&&(typeof o.text!=='string'||!o.text.trim()||o.text.length>100||/[\r\n]/.test(o.text)))throw Error('請輸入 1–100 字單行浮水印。');
 }
 if(o.number&&(!Number.isSafeInteger(o.start)||o.start<1||o.start>999999||!['left','center','right'].includes(o.numberPosition)||!['plain','zh','total'].includes(o.numberStyle)))throw Error('頁碼設定無效。');
 return o;
}
export function numberLabel(n,total,style){return style==='zh'?'第 '+n+' 頁':style==='total'?n+' / '+total:String(n);}
export function sizeComparison(before,after){
 if(!Number.isSafeInteger(before)||before<=0||!Number.isSafeInteger(after)||after<=0)throw Error('檔案大小無效。');
 return {smaller:after<before,percent:(before-after)/before*100};
}
export function checkZipEntries(entries){
 if(!Array.isArray(entries)||!entries.length||entries.length>MAX_OUTPUTS)throw Error('ZIP 最多包含 50 份輸出。');
 let total=0,overhead=22;const names=new Set();
 for(const e of entries){
  if(!/^PDF-Tool-Box(?:-[A-Za-z0-9-]+)?\.(?:pdf|png|jpg)$/.test(e.name)||names.has(e.name)||!(e.blob instanceof Blob)||e.blob.size<=0)throw Error('ZIP 檔案名稱或資料無效。');
  names.add(e.name);total+=e.blob.size;overhead+=76+2*e.name.length;
 }
 if(total+overhead>MAX_BYTES)throw Error('ZIP 打包後將超過 100 MB，請分批下載。');return total;
}
