import * as lib from './vendor/pdf-lib/pdf-lib.mjs';
import {createDocumentCore} from './document-core.mjs';
const core=createDocumentCore(lib);
self.onmessage=async e=>{
 const {action,file,items,mode,overlays}=e.data;const progress=(done,total,label)=>self.postMessage({type:'progress',done,total,label});
 try{
  if(action==='inspectRaster')self.postMessage({type:'result',data:await core.inspectRaster(file)});
  else if(action==='inspect')self.postMessage({type:'result',data:await core.inspect(file,progress)});
  else{
   let data;if(action==='optimize')data=await core.optimize(file,progress);
   else if(action==='images')data=await core.createImagesPdf(items,mode,progress);
   else if(action==='stamp')data=await core.stamp(file,overlays,progress);
   else throw Error('操作不受支援。');
   self.postMessage({type:'result',data},[data.bytes.buffer]);
  }
 }catch(e){self.postMessage({type:'error',message:String(e?.message||'無法處理文件。')});}
};
