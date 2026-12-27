import {checkZipEntries} from './document-policy.mjs';
export function startZip(entries,onProgress=()=>{}){
 checkZipEntries(entries);const worker=new Worker(new URL('./zip-worker.mjs',import.meta.url),{type:'module'});let rejector,active=true,timer;
 const finish=()=>{if(!active)return false;active=false;clearTimeout(timer);worker.terminate();return true;};
 const promise=new Promise((resolve,reject)=>{
  rejector=reject;timer=setTimeout(()=>{if(finish())reject(Error('ZIP 打包逾時，請分批處理。'));},120000);
  worker.onmessage=e=>{if(!active)return;const v=e.data;if(v.type==='progress')onProgress(v.percent);else if(v.type==='result'){if(finish())resolve(new Blob([v.data],{type:'application/zip'}));}else if(v.type==='error'){if(finish())reject(Error(v.message));}};
  worker.onerror=worker.onmessageerror=()=>{if(finish())reject(Error('ZIP 背景引擎錯誤。'));};
  try{worker.postMessage({entries});}catch(e){if(finish())reject(e);}
 });
 return {promise,cancel(){if(finish())rejector(new DOMException('Cancelled','AbortError'));}};
}
