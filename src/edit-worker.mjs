import * as lib from './vendor/pdf-lib/pdf-lib.mjs';
import {createEditCore} from './edit-core.mjs';
const core=createEditCore(lib);
self.onmessage=async e=>{
 const {action,file,overlays}=e.data;
 const progress=(done,total,label)=>self.postMessage({type:'progress',done,total,label});
 try{
  if(action==='inspect')self.postMessage({type:'result',data:await core.inspect(file,progress)});
  else if(action==='generate'){const data=await core.generate(file,overlays,progress);self.postMessage({type:'result',data},[data.bytes.buffer]);}
  else throw Error('操作不受支援。');
 }catch(e){self.postMessage({type:'error',message:String(e?.message||'無法處理 PDF。')});}
};
