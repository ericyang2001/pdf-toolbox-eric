export const MAX_BYTES=100_000_000;
export const MAX_FILES=50;
export const MAX_PAGES=1000;
export const PIXEL_BUDGET=8_000_000;
export const IMAGE_PIXELS=16_000_000;
export const MAX_DIMENSION=4096;
export function formatSize(n){
 if(!Number.isSafeInteger(n)||n<0)throw new TypeError('Invalid byte count');
 if(n>0&&n<1000)return n+' B';
 if(n>=1000&&n<1_000_000)return (n/1000).toLocaleString('zh-TW',{maximumFractionDigits:1})+' KB';
 return (n/1_000_000).toLocaleString('zh-TW',{maximumFractionDigits:2})+' MB';
}
export function checkBudget(existing,incoming){
 const all=[...existing,...incoming];
 if(all.length>MAX_FILES)throw Error('一次最多選取 50 個檔案。');
 let total=0;
 for(const f of all){
  if(!Number.isSafeInteger(f.size)||f.size<=0)throw Error('檔案為空或容量無效。');
  if(f.size>MAX_BYTES)throw Error('單一檔案超過 100 MB。');
  total+=f.size;
  if(total>MAX_BYTES)throw Error('選取的檔案合計超過 100 MB。');
 }
 return total;
}
export function hasPdfHeader(bytes){
 // Require an actual PDF version header near the start, not a MIME claim.
 const prefix=new TextDecoder('ascii').decode(bytes.subarray(0,1024));
 return /%PDF-[12]\.\d/.test(prefix);
}
export async function validateFiles(existing,incoming,alive=()=>true){
 checkBudget(existing,incoming);
 for(const f of incoming){
  if(!alive())throw new DOMException('Cancelled','AbortError');
  const header=new Uint8Array(await f.slice(0,1024).arrayBuffer());
  if(!alive())throw new DOMException('Cancelled','AbortError');
  if(!hasPdfHeader(header))throw Error('發現非 PDF 或無效的 PDF 標頭，未載入任何新檔案。');
 }
 return checkBudget(existing,incoming);
}
export function canvasScale(width,height,desired,maxPixels=PIXEL_BUDGET,maxDim=MAX_DIMENSION){
 if(![width,height,desired,maxPixels,maxDim].every(x=>Number.isFinite(x)&&x>0))throw Error('頁面尺寸無效。');
 const scale=Math.min(desired,Math.sqrt(maxPixels/width/height),maxDim/width,maxDim/height);
 const w=Math.max(1,Math.floor(width*scale)),h=Math.max(1,Math.floor(height*scale));
 if(w*h>maxPixels||w>maxDim||h>maxDim)throw Error('頁面超過渲染安全限制。');
 return {scale,width:w,height:h};
}
