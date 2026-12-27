import {MAX_PAGES} from './file-policy.mjs';
export const MAX_OUTPUTS=50;
export const MAX_OUTPUT_BYTES=100_000_000;
export const A4=Object.freeze({width:595.28,height:841.89});
export const rotation=n=>((n%360)+360)%360;
export function checkPlan(plan){
 if(!Array.isArray(plan)||plan.length>MAX_PAGES)throw Error('工作頁面最多 1,000 頁。');
 const ids=new Set();
 for(const p of plan){
  if(!p||!Number.isSafeInteger(p.id)||ids.has(p.id)||!Number.isInteger(p.turn)||p.turn%90!==0||p.turn<0||p.turn>=360)throw Error('頁面資料無效。');
  ids.add(p.id);
  if(p.blank){if(![p.width,p.height].every(n=>Number.isFinite(n)&&n>0&&n<=14400))throw Error('空白頁尺寸無效。');}
  else if(!Number.isSafeInteger(p.sourceId)||!Number.isSafeInteger(p.index)||p.index<0)throw Error('來源頁面無效。');
 }
 return plan;
}
export function appendPages(plan,sources,nextId){
 const added=[];
 for(const source of sources)for(const page of source.pages)added.push({id:nextId(),sourceId:source.id,index:page.index,width:page.width,height:page.height,originalRotation:page.rotation,turn:0,blank:false});
 return checkPlan([...plan,...added]);
}
export function selectedPages(plan,ids){return plan.filter(p=>ids.has(p.id));}
export function deletePages(plan,ids){return checkPlan(plan.filter(p=>!ids.has(p.id)));}
export function rotatePages(plan,ids,amount){if(!Number.isInteger(amount)||amount%90)throw Error('旋轉角度不正確。');return checkPlan(plan.map(p=>ids.has(p.id)?{...p,turn:rotation(p.turn+amount)}:p));}
export function duplicatePages(plan,ids,nextId){return checkPlan(plan.flatMap(p=>ids.has(p.id)?[p,{...p,id:nextId()}]:[p]));}
export function insertBlank(plan,afterId,nextId,landscape=false){
 const index=afterId==null?plan.length:plan.findIndex(p=>p.id===afterId)+1;
 if(afterId!=null&&!index)throw Error('插入位置不存在。');
 const blank={id:nextId(),blank:true,width:landscape?A4.height:A4.width,height:landscape?A4.width:A4.height,originalRotation:0,turn:0};
 return checkPlan([...plan.slice(0,index),blank,...plan.slice(index)]);
}
export function movePage(plan,id,targetId){
 if(id===targetId)return plan.slice();
 const from=plan.findIndex(p=>p.id===id),to=plan.findIndex(p=>p.id===targetId);
 if(from<0||to<0)throw Error('頁面位置無效。');
 const next=plan.slice(),[p]=next.splice(from,1);next.splice(to,0,p);return checkPlan(next);
}
export function insertSources(plan,sources,afterId,nextId){
 const added=appendPages([],sources,nextId);
 const i=afterId===null?plan.length:plan.findIndex(p=>p.id===afterId)+1;
 if(afterId!==null&&!i)throw Error('插入位置不存在。');
 return checkPlan([...plan.slice(0,i),...added,...plan.slice(i)]);
}
export function parseSplit(spec,plan){
 checkPlan(plan);
 const parts=String(spec).trim().split(/[,，]/);
 if(!parts[0]||parts.length>MAX_OUTPUTS)throw Error('請輸入分割範圍；最多 50 份輸出。');
 const seen=new Set();
 return parts.map(part=>{
  const m=part.trim().match(/^(\d+)(?:\s*[-–]\s*(\d+))?$/);
  if(!m)throw Error('範圍格式錯誤，例如 1-3,4-6。');
  const start=Number(m[1]),end=Number(m[2]??m[1]);
  if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<1||end<start||end>plan.length)throw Error('分割範圍超出目前頁面。');
  const group=[];
  for(let i=start;i<=end;i++){if(seen.has(i))throw Error('分割範圍不得重疊。');seen.add(i);group.push(plan[i-1]);}
  return group;
 });
}
export function makeGroups(plan,mode,ids,range=''){
 checkPlan(plan);
 const result=mode==='split'?parseSplit(range,plan):mode==='extract'?[selectedPages(plan,ids)]:mode==='all'?[plan.slice()]:null;
 if(!result||result.some(g=>!g.length))throw Error('請選取至少一頁。');
 return result;
}
