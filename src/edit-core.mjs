import {createPageCore} from './page-core.mjs';
import {MAX_EDIT_PAGES,MAX_OVERLAY_BYTES,MAX_OVERLAY_PIXELS,imageHeader,effectiveView,placement} from './edit-policy.mjs';
export function createEditCore(lib){
 const core=createPageCore(lib);
 return {
  inspect:async(file,progress)=>(await core.inspect([{id:1,file}],progress))[0].pages,
  async generate(file,overlays,progress=()=>{}){
   if(!Array.isArray(overlays)||!overlays.length||overlays.length>MAX_EDIT_PAGES)throw Error('請至少新增一個編輯物件，最多編輯 100 頁。');
   const sources=[{id:1,file}],info=await core.inspect(sources,progress),map=new Map();let total=0;
   for(const o of overlays){
    if(!Number.isSafeInteger(o.page)||o.page<1||o.page>info[0].pages.length||map.has(o.page)||!(o.bytes instanceof Uint8Array))throw Error('輸出圖層資料不正確。');
    total+=o.bytes.byteLength;if(total>MAX_OVERLAY_BYTES)throw Error('新增圖層合計超過 60 MB，請分批編輯。');
    const img=imageHeader(o.bytes);if(img.type!=='image/png'||img.width*img.height>MAX_OVERLAY_PIXELS||img.width>3000||img.height>3000)throw Error('輸出圖層尺寸無效。');
    placement(o.view,o.rotation);map.set(o.page,o);
   }
   const plan=info[0].pages.map((p,i)=>({id:i+1,sourceId:1,index:i,turn:0,blank:false}));
   const results=await core.generate(sources,[plan],progress,async(dest,page,p)=>{
    const o=map.get(p.index+1);if(!o)return;
    const view=effectiveView(page.getMediaBox(),page.getCropBox()),turn=((page.getRotation().angle%360)+360)%360;
    if(o.rotation!==turn||view.some((v,i)=>Math.abs(v-o.view[i])>.01))throw Error('預覽與輸出頁面的裁切／旋轉不一致，已停止輸出。');
    const pos=placement(view,turn);
    const im=await dest.embedPng(o.bytes);
    page.drawImage(im,{x:pos.x,y:pos.y,width:pos.width,height:pos.height,rotate:lib.degrees(pos.rotation)});
   });
   return results[0];
  }
 };
}
