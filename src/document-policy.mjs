import {MAX_BYTES,MAX_PAGES,IMAGE_PIXELS,canvasScale,checkBudget} from './file-policy.mjs';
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
// WebP is opt-in for image-to-PDF input only; editor, watermark and worker
// raster outputs keep the original PNG/JPEG-only parser.
// Strict single-image subset of the WebP RIFF container (Google specification).
function exifOrientation(bytes,start,length,bad){
 // EXIF IFD0 only. Accept TIFF directly or the conventional Exif prefix.
 // Never follow metadata offsets other than the bounded first directory.
 if(length>=6&&String.fromCharCode(...bytes.subarray(start,start+6))==='Exif\0\0'){start+=6;length-=6;}
 if(length<8)bad();
 const v=new DataView(bytes.buffer,bytes.byteOffset+start,length);
 const order=v.getUint16(0),little=order===0x4949;
 if((!little&&order!==0x4d4d)||v.getUint16(2,little)!==42)bad();
 const offset=v.getUint32(4,little);
 if(offset<8||offset+2>length)bad();
 const count=v.getUint16(offset,little);
 if(count>256||offset+2+12*count+4>length)bad();
 let orientation=1,found=false;
 for(let i=0;i<count;i++){
  const p=offset+2+12*i;
  if(v.getUint16(p,little)!==0x112)continue;
  if(found||v.getUint16(p+2,little)!==3||v.getUint32(p+4,little)!==1)bad();
  orientation=v.getUint16(p+8,little);found=true;
  if(orientation<1||orientation>8)bad();
 }
 return orientation;
}
function webpHeader(bytes,decode=false){
 const bad=()=>{throw Error('WebP 圖片格式無效或含不支援的資料，請轉成 PNG 再試。');};
 const oversized=()=>{throw Error('單張圖片最多 1,600 萬像素、單邊 8192 px。');};
 const animated=()=>{throw Error('不支援動畫 WebP，請先將單張畫面另存成 PNG。');};
 const sizeOK=(w,h)=>{if(w<1||h<1||w>8192||h>8192||w*h>IMAGE_PIXELS)oversized();};
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 const cc=p=>String.fromCharCode(bytes[p],bytes[p+1],bytes[p+2],bytes[p+3]);
 const u24=p=>bytes[p]+bytes[p+1]*256+bytes[p+2]*65536;
 if(bytes.length<20||cc(0)!=='RIFF'||cc(8)!=='WEBP'||v.getUint32(4,true)!==bytes.length-8)bad();
 let canvas=null,flags=0,frame=null,alpha=null,orientation=1;
 const seen=new Set(),parts=[];
 for(let p=12;p<bytes.length;){
  if(p+8>bytes.length||seen.size>=6)bad();
  const name=cc(p),n=v.getUint32(p+4,true),s=p+8,end=s+n,next=end+(n%2);
  if(next>bytes.length||(n%2&&bytes[end]!==0)||seen.has(name))bad();
  if(name==='ANIM'||name==='ANMF')animated();
  if(name==='VP8X'){
   if(p!==12||n!==10)bad();
   flags=bytes[s];
   if(flags&2)animated();
   if((flags&0xc1)||u24(s+1)!==0)bad();
   canvas={width:u24(s+4)+1,height:u24(s+7)+1};sizeOK(canvas.width,canvas.height);
  }else if(name==='VP8 '){
   if(frame||n<11||(!canvas&&p!==12))bad();
   const tag=u24(s);
   if((tag&1)||((tag>>>1)&7)>3||!(tag&16)||(tag>>>5)<1||(tag>>>5)>n-10||
      bytes[s+3]!==0x9d||bytes[s+4]!==1||bytes[s+5]!==0x2a)bad();
   const w=v.getUint16(s+6,true),h=v.getUint16(s+8,true);
   if((w&0xc000)||(h&0xc000))bad();
   sizeOK(w,h);frame={width:w,height:h,alpha:!!alpha};
  }else if(name==='VP8L'){
   if(frame||alpha||n<6||(!canvas&&p!==12)||bytes[s]!==0x2f)bad();
   const bits=v.getUint32(s+1,true);
   if(bits>>>29)bad();
   const w=(bits&0x3fff)+1,h=((bits>>>14)&0x3fff)+1;
   sizeOK(w,h);frame={width:w,height:h,alpha:!!(bits&0x10000000)};
  }else if(name==='ALPH'){
   if(!canvas||frame||n<2||!(flags&16))bad();
   const a=bytes[s];
   if((a&0xc0)||(a&3)>1||((a>>>4)&3)>1)bad();
   alpha={length:n-1,raw:(a&3)===0};
  }else if(name==='ICCP'||name==='EXIF'||name==='XMP '){
   if(!canvas||!n||(name==='ICCP'&&(frame||alpha)))bad();
   if(name==='EXIF')orientation=exifOrientation(bytes,s,n,bad);
  }else bad(); // unknown/unsupported chunks deliberately fail closed
  // Native decoder receives no EXIF/XMP metadata: browsers disagree on
  // orientation. Correct it exactly once in our own bounded canvas instead.
  if(decode&&name!=='EXIF'&&name!=='XMP '){
   let part=bytes.subarray(p,next);
   if(name==='VP8X'){part=part.slice();part[8]&=~12;}
   parts.push(part);
  }
  seen.add(name);p=next;
 }
 if(!frame||(!canvas&&seen.size!==1))bad();
 if(canvas){
  if(canvas.width!==frame.width||canvas.height!==frame.height)bad();
  if(!!(flags&32)!==seen.has('ICCP')||!!(flags&8)!==seen.has('EXIF')||
     !!(flags&4)!==seen.has('XMP ')||!!(flags&16)!==frame.alpha)bad();
 }
 if(alpha?.raw&&alpha.length!==frame.width*frame.height)bad();
 const meta={width:frame.width,height:frame.height,type:'image/webp',orientation};
 if(!decode)return meta;
 const prefix=bytes.slice(0,12);
 new DataView(prefix.buffer).setUint32(4,4+parts.reduce((sum,p)=>sum+p.length,0),true);
 return {meta,blob:new Blob([prefix,...parts],{type:meta.type})};
}
export function photoInputHeader(bytes){
 if(!(bytes instanceof Uint8Array)||!bytes.length||bytes.length>MAX_IMAGE_BYTES)throw Error('單張圖片最多 10 MB，且不得為空。');
 if(bytes.length>=4&&bytes[0]===82&&bytes[1]===73&&bytes[2]===70&&bytes[3]===70)return webpHeader(bytes);
 try{return imageHeader(bytes);}catch(e){
  if(e.message.startsWith('僅支援有效 PNG 或 JPEG'))throw Error('僅支援有效 PNG、JPEG 或靜態 WebP，單張最多 1,600 萬像素、單邊 8192 px。');
  throw e;
 }
}
export function photoDecodeInput(bytes){
 const meta=photoInputHeader(bytes);
 return meta.type==='image/webp'?webpHeader(bytes,true):{meta,blob:new Blob([bytes],{type:meta.type})};
}
export function photoBitmapMatches(meta,w,h){
 // WebP decoder receives the raw pixel orientation, no EXIF to auto-rotate.
 if(meta.type==='image/webp')return w===meta.width&&h===meta.height;
 return w*h===meta.width*meta.height;
}
export function photoOrientation(w,h,orientation=1){
 const matrix=[
  [1,0,0,1,0,0],[-1,0,0,1,w,0],[-1,0,0,-1,w,h],[1,0,0,-1,0,h],
  [0,1,1,0,0,0],[0,1,-1,0,h,0],[0,-1,-1,0,h,w],[0,-1,1,0,0,w]
 ][orientation-1];
 if(!matrix)throw Error('圖片方向無效。');
 return {width:orientation>=5?h:w,height:orientation>=5?w:h,matrix};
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
