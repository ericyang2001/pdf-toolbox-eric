import {checkBudget,MAX_PAGES,hasPdfHeader} from './file-policy.mjs';
import {checkPlan,MAX_OUTPUTS,MAX_OUTPUT_BYTES,rotation} from './page-plan.mjs';
// Rebuild a new document from page content rather than modify the source file.
// Deliberately omit interactive annotations and selected active/metadata page keys.
// This is not a universal PDF sanitizer or permanent redaction tool.
const DROP_PAGE_KEYS=['Annots','AA','A','AF','Metadata','PieceInfo','PresSteps','B','Thumb','StructParents','OpenAction'];
export function createPageCore(lib){
 const {PDFDocument,PDFName,degrees}=lib;
 async function load(file){
  if(!file||!Number.isSafeInteger(file.size))throw Error('檔案資料無效。');
  const bytes=new Uint8Array(await file.arrayBuffer());
  if(!hasPdfHeader(bytes))throw Error('來源不是有效 PDF。');
  let doc,count;
  try{doc=await PDFDocument.load(bytes,{ignoreEncryption:false,updateMetadata:false,throwOnInvalidObject:true});count=doc.getPageCount();}
  catch(e){if(/encrypt|password/i.test(String(e?.message)))throw Error('加密 PDF 尚不支援頁面管理。');throw Error('無法解析 PDF，文件可能已損毀或不受支援。');}
  if(count<1||count>MAX_PAGES)throw Error('單份 PDF 頁數超出安全限制。');
  return doc;
 }
 async function inspect(sources,onProgress=()=>{}){
  checkBudget([],sources.map(s=>s.file));const ids=new Set(),result=[];
  let count=0;
  for(const [i,source] of sources.entries()){
   if(!Number.isSafeInteger(source.id)||ids.has(source.id))throw Error('檔案識別資料無效。');ids.add(source.id);
   onProgress(i,sources.length,'檢查來源 PDF');
   const doc=await load(source.file);
   const pages=doc.getPages().map((p,index)=>{
    const {width,height}=p.getSize(),r=p.getRotation().angle;
    if(![width,height].every(n=>Number.isFinite(n)&&n>0)||!Number.isInteger(r)||r%90!==0)throw Error('來源 PDF 頁面尺寸或旋轉不受支援。');
    return {index,width,height,rotation:rotation(r)};
   });
   count+=pages.length;if(count>MAX_PAGES)throw Error('工作頁面最多 1,000 頁。');
   result.push({id:source.id,pages});
  }
  onProgress(sources.length,sources.length,'來源 PDF 檢查完成');return result;
 }
 async function generate(sources,groups,onProgress=()=>{},decorate=null){
  checkBudget([],sources.map(s=>s.file));
  if(!Array.isArray(groups)||!groups.length||groups.length>MAX_OUTPUTS)throw Error('最多 50 份輸出。');
  let total=0;const seen=new Set(),needed=new Set();
  for(const group of groups){checkPlan(group);if(!group.length)throw Error('輸出不能沒有頁面。');total+=group.length;for(const p of group){if(seen.has(p.id))throw Error('重疊的輸出頁面。');seen.add(p.id);if(!p.blank)needed.add(p.sourceId);}}
  if(total>MAX_PAGES)throw Error('輸出總頁數超過 1,000 頁。');
  const map=new Map(),sourceIds=new Set();let i=0;
  for(const s of sources){
   if(!Number.isSafeInteger(s.id)||sourceIds.has(s.id))throw Error('來源識別資料無效。');sourceIds.add(s.id);
   if(!needed.has(s.id))continue;
   onProgress(i++,needed.size+groups.length,'載入來源 PDF');
   const doc=await load(s.file);
   for(const p of doc.getPages())for(const key of DROP_PAGE_KEYS)p.node.delete(PDFName.of(key));
   map.set(s.id,doc);
  }
  for(const id of needed)if(!map.has(id))throw Error('來源文件已不存在。');
  const results=[];let byteTotal=0;
  for(const group of groups){
   const dest=await PDFDocument.create({updateMetadata:false});
   const bySource=new Map(),copied=new Map();
   for(const p of group)if(!p.blank){if(!bySource.has(p.sourceId))bySource.set(p.sourceId,[]);bySource.get(p.sourceId).push(p);}
   for(const [sourceId,items] of bySource){
    const source=map.get(sourceId);
    for(const p of items)if(p.index>=source.getPageCount())throw Error('來源頁碼已超出頁數。');
    const pages=await dest.copyPages(source,items.map(p=>p.index));
    items.forEach((p,j)=>copied.set(p.id,pages[j]));
   }
   for(const p of group){
    const page=p.blank?dest.addPage([p.width,p.height]):dest.addPage(copied.get(p.id));
    page.setRotation(degrees(rotation(page.getRotation().angle+p.turn)));
    if(decorate)await decorate(dest,page,p);
   }
   const bytes=await dest.save({useObjectStreams:true,addDefaultPage:false,updateFieldAppearances:false});
   byteTotal+=bytes.byteLength;
   if(byteTotal>MAX_OUTPUT_BYTES)throw Error('產生的 PDF 合計超過 100 MB，請減少頁面或分批輸出。');
   results.push({bytes,pages:group.length});
   onProgress(++i,needed.size+groups.length,'建立輸出 PDF');
  }
  return results;
 }
 return {inspect,generate};
}
