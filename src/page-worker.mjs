import * as lib from './vendor/pdf-lib/pdf-lib.mjs';
import {createPageCore} from './page-core.mjs';
const core=createPageCore(lib);
self.onmessage=async e=>{
 const {action,sources,groups}=e.data;
 const progress=(done,total,label)=>self.postMessage({type:'progress',done,total,label});
 try{
  if(!Array.isArray(sources))throw Error('來源資料無效。');
  if(action==='inspect')self.postMessage({type:'result',data:await core.inspect(sources,progress)});
  else if(action==='generate'){
   const data=await core.generate(sources,groups,progress);
   self.postMessage({type:'result',data},data.map(r=>r.bytes.buffer));
  }else throw Error('操作不受支援。');
 }catch(e){self.postMessage({type:'error',message:String(e?.message||'無法處理 PDF。')});}
};
