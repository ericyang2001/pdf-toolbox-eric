// Bound asynchronous operations, not OS/browser synchronous resource exhaustion.
export const PDF_TASK_TIMEOUT_MS=120_000;
export function withDeadline(promise,stop,{ms=PDF_TASK_TIMEOUT_MS,message='PDF 處理逾時，已停止。'}={}){
 let timer;
 const deadline=new Promise((_,reject)=>{timer=setTimeout(()=>{
  reject(Error(message));
  try{Promise.resolve(stop()).catch(()=>{});}catch{}
 },ms);});
 return Promise.race([promise,deadline]).finally(()=>clearTimeout(timer));
}
