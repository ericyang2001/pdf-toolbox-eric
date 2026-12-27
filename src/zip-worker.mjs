import './vendor/jszip/jszip.min.js';
import {checkZipEntries} from './document-policy.mjs';
import {MAX_BYTES} from './file-policy.mjs';
self.onmessage=async e=>{
 try{
  const entries=e.data.entries;checkZipEntries(entries);const zip=new self.JSZip();
  for(const entry of entries)zip.file(entry.name,await entry.blob.arrayBuffer(),{compression:'STORE',date:new Date(2000,0,1,0,0,0),createFolders:false});
  const data=await zip.generateAsync({type:'uint8array',compression:'STORE',streamFiles:false},v=>self.postMessage({type:'progress',percent:Math.round(v.percent)}));
  if(data.byteLength>MAX_BYTES)throw Error('ZIP 超過 100 MB，請分批下載。');
  self.postMessage({type:'result',data},[data.buffer]);
 }catch(e){self.postMessage({type:'error',message:String(e?.message||'ZIP 建立失敗。')});}
};
