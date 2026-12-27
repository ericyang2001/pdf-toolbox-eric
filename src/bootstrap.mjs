// Local safety gate. It supplements, but never replaces, separate-origin hosting
// and actual HTTP security headers. A compromised host can alter this code.
const main=document.getElementById('main'),message=document.getElementById('security-status');
let blocked=false;
function block(reason){
 if(blocked)return;
 blocked=true;main.hidden=true;main.inert=true;
 for(const input of main.querySelectorAll('input[type=file]')){input.value='';input.disabled=true;}
 document.querySelectorAll('header button, footer button').forEach(b=>b.disabled=true);
 document.getElementById('info-dialog')?.close();
 message.hidden=false;message.textContent=reason;
 window.dispatchEvent(new Event('pdf-toolbox-security-block'));
}
async function check(){
 if(!window.isSecureContext||window.top!==window.self||window.opener){
  block('安全檢查未通過。請使用 HTTPS 並在獨立分頁直接開啟本站。');return;
 }
 try{
  const sw=navigator.serviceWorker;
  if(sw){
   sw.addEventListener('controllerchange',()=>{if(sw.controller)block('偵測到 Service Worker 控制，已停止處理並清除工作資料。請使用獨立網站來源。');});
   let timer;
   try{
    const registration=await Promise.race([sw.getRegistration(location.href),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('安全檢查逾時')),5000);})]);
    if(sw.controller||registration){block('此網站來源已有 Service Worker 控制或註冊，為保護文件已停止使用。請使用獨立網站來源。');return;}
   }finally{clearTimeout(timer);}
  }
  if(blocked)return;
  await import('./app.mjs');
  if(blocked){window.dispatchEvent(new Event('pdf-toolbox-security-block'));return;}
  main.inert=false;main.hidden=false;message.hidden=true;
 }catch{block('安全檢查或網站初始化失敗，尚未開放文件處理。請重新開啟本站。');}
}
void check();
