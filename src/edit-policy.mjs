import {MAX_BYTES,IMAGE_PIXELS,canvasScale} from './file-policy.mjs';
export const MAX_IMAGE_BYTES=10_000_000,MAX_IMAGES=20,MAX_DECODED_PIXELS=32_000_000,MAX_OBJECTS=500,MAX_PAGE_OBJECTS=100,MAX_POINTS=1000,MAX_EDIT_PAGES=100,MAX_OVERLAY_BYTES=60_000_000,MAX_OVERLAY_PIXELS=5_000_000;
export const kinds=['text','image','highlight','rect','ellipse','pen'];
export const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
export function rectFrom(a,b){return {x:Math.min(a.x,b.x),y:Math.min(a.y,b.y),w:Math.abs(a.x-b.x),h:Math.abs(a.y-b.y)};}
export function constrainRect(r){
 const w=clamp(r.w,.005,1),h=clamp(r.h,.005,1);
 return {x:clamp(r.x,0,1-w),y:clamp(r.y,0,1-h),w,h};
}
export function checkObject(o){
 if(!o||!kinds.includes(o.kind)||!Number.isSafeInteger(o.id)||!['x','y','w','h','opacity','size'].every(k=>Number.isFinite(o[k]))||
  o.x<0||o.y<0||o.w<.005||o.h<.005||o.x+o.w>1.000001||o.y+o.h>1.000001||
  o.opacity<.05||o.opacity>1||o.size<5||o.size>100||!/^#[0-9a-f]{6}$/i.test(o.color))throw Error('編輯物件資料不正確。');
 if(o.kind==='text'&&(typeof o.text!=='string'||!o.text.trim()||o.text.length>1000))throw Error('請輸入 1–1,000 字文字。');
 if(o.kind==='image'&&!Number.isSafeInteger(o.imageId))throw Error('圖片資料無效。');
 if(o.kind==='pen'&&(!Array.isArray(o.points)||o.points.length<2||o.points.length>MAX_POINTS||o.points.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.x<0||p.x>1||p.y<0||p.y>1)))throw Error('手繪路徑無效。');
 return o;
}
export function checkEditMap(map){
 let count=0;const ids=new Set();
 if(map.size>MAX_EDIT_PAGES)throw Error('每次最多編輯 100 個不同頁面。');
 for(const [page,objects] of map){
  if(!Number.isSafeInteger(page)||page<1||!Array.isArray(objects)||objects.length>MAX_PAGE_OBJECTS)throw Error('單頁最多 100 個編輯物件。');
  for(const o of objects){checkObject(o);if(ids.has(o.id))throw Error('編輯物件重複。');ids.add(o.id);count++;}
 }
 if(count>MAX_OBJECTS)throw Error('每份文件最多 500 個編輯物件。');return count;
}
export function checkImageBudget(pdfSize,images,file,dimensions){
 if(!Number.isSafeInteger(file.size)||file.size<=0||file.size>MAX_IMAGE_BYTES)throw Error('單張圖片最多 10 MB。');
 if(images.length>=MAX_IMAGES)throw Error('每份文件最多加入 20 張圖片。');
 if(pdfSize+file.size+images.reduce((n,i)=>n+i.bytes,0)>MAX_BYTES)throw Error('PDF 與圖片合計超過 100 MB。');
 if(dimensions&&dimensions.width*dimensions.height+images.reduce((n,i)=>n+i.pixels,0)>MAX_DECODED_PIXELS)throw Error('圖片總像素超過安全限制。');
}
// Read trusted image dimensions from actual binary headers BEFORE decoding. No SVG/GIF.
export function imageHeader(bytes){
 if(!(bytes instanceof Uint8Array)||bytes.length<24)throw Error('圖片格式無效。');
 const dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 let width=0,height=0,type;
 if([137,80,78,71,13,10,26,10].every((n,i)=>bytes[i]===n)&&dv.getUint32(8)===13&&dv.getUint32(12)===0x49484452){
  width=dv.getUint32(16);height=dv.getUint32(20);type='image/png';
 }else if(bytes[0]===255&&bytes[1]===216){
  let i=2;
  while(i+3<bytes.length){
   if(bytes[i++]!==255)break;
   while(bytes[i]===255)i++;
   const m=bytes[i++];
   if(m===0xd9||m===0xda||i+2>bytes.length)break;
   if(m===0x01||(m>=0xd0&&m<=0xd7))continue;
   const len=dv.getUint16(i);if(len<2||i+len>bytes.length)break;
   if([0xc0,0xc1,0xc2].includes(m)&&len>=8){height=dv.getUint16(i+3);width=dv.getUint16(i+5);type='image/jpeg';break;}
   i+=len;
  }
 }
 if(!type||!width||!height||width>8192||height>8192||width*height>IMAGE_PIXELS)throw Error('僅支援有效 PNG 或 JPEG，單張最多 1,600 萬像素、單邊 8192 px。');
 return {width,height,type};
}
export function overlaySize(width,height){return canvasScale(width,height,Math.max(2,1600/Math.max(width,height)),MAX_OVERLAY_PIXELS,3000);}
export function placement(view,angle){
 if(!Array.isArray(view)||view.length!==4||!view.every(Number.isFinite))throw Error('頁面裁切範圍無效。');
 const [x,y,r,t]=view,w=r-x,h=t-y,turn=((angle%360)+360)%360;
 if(w<=0||h<=0||![0,90,180,270].includes(turn))throw Error('頁面幾何不受支援。');
 return turn===0?{x,y,width:w,height:h,rotation:0}:turn===90?{x:r,y,width:h,height:w,rotation:90}:turn===180?{x:r,y:t,width:w,height:h,rotation:180}:{x,y:t,width:h,height:w,rotation:270};
}
export function effectiveView(media,crop){
 const l=Math.max(media.x,crop.x),b=Math.max(media.y,crop.y),r=Math.min(media.x+media.width,crop.x+crop.width),t=Math.min(media.y+media.height,crop.y+crop.height);
 return r>l&&t>b?[l,b,r,t]:[media.x,media.y,media.x+media.width,media.y+media.height];
}
