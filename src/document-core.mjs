import {createPageCore} from './page-core.mjs';
import {createEditCore} from './edit-core.mjs';
import {MAX_BYTES} from './file-policy.mjs';
import {photoLayout,checkRasterImages,rasterPage,MAX_IMAGE_INPUTS} from './document-policy.mjs';
export function createDocumentCore(lib){
 const pageCore=createPageCore(lib),editCore=createEditCore(lib);
 async function inspect(file,progress){return (await pageCore.inspect([{id:1,file}],progress))[0].pages;}
 async function optimize(file,progress){const pages=await inspect(file,progress),plan=pages.map((p,i)=>({id:i+1,sourceId:1,index:i,turn:0,blank:false}));return (await pageCore.generate([{id:1,file}],[plan],progress))[0];}
 async function createImagesPdf(items,mode,progress=()=>{}){
  checkRasterImages(items,mode==='raster'?100:MAX_IMAGE_INPUTS);
  const doc=await lib.PDFDocument.create({updateMetadata:false});
  for(const [i,item] of items.entries()){
   const info=rasterPage(item);let layout;
   if(mode==='raster'){
    if(![item.width,item.height].every(n=>Number.isFinite(n)&&n>0&&n<=14400))throw Error('頁面尺寸不受支援。');
    if(Math.abs((info.width/info.height)/(item.width/item.height)-1)>.04)throw Error('影像比例與來源頁面不符。');
    layout={width:item.width,height:item.height,x:0,y:0,drawWidth:item.width,drawHeight:item.height};
   }else layout=photoLayout(info.width,info.height,mode);
   const page=doc.addPage([layout.width,layout.height]),image=info.type==='image/png'?await doc.embedPng(item.bytes):await doc.embedJpg(item.bytes);
   page.drawImage(image,{x:layout.x,y:layout.y,width:layout.drawWidth,height:layout.drawHeight});progress(i+1,items.length,'建立 PDF');
  }
  const bytes=await doc.save({useObjectStreams:true,addDefaultPage:false,updateFieldAppearances:false});
  if(bytes.byteLength>MAX_BYTES)throw Error('輸出 PDF 超過 100 MB，請分批處理。');
  return {bytes,pages:items.length};
 }
 return {inspect,optimize,createImagesPdf,stamp:(file,overlays,progress)=>editCore.generate(file,overlays,progress)};
}
