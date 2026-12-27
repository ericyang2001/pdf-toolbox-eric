import {validateStamp,numberLabel} from './document-policy.mjs';
const font=n=>n+'px "Noto Sans CJK TC", "Microsoft JhengHei", "PingFang TC", sans-serif';
export function paintStamp(canvas,options,bitmap,number,total){
 const o=validateStamp(options),ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height,short=Math.min(w,h);
 if(!ctx)throw Error('無法建立浮水印圖層。');
 ctx.clearRect(0,0,w,h);
 if(o.mark){
  ctx.save();ctx.globalAlpha=o.opacity;ctx.translate(w/2,h/2);
  if(o.markPosition==='diagonal')ctx.rotate(-Math.PI/6);
  if(o.markType==='text'){
   let size=short*.1;ctx.font=font(size);size*=Math.min(1,short*.72/Math.max(1,ctx.measureText(o.text).width));ctx.font=font(size);
   ctx.fillStyle=o.color;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(o.text,0,0);
  }else{
   if(!bitmap)throw Error('請選擇浮水印圖片。');
   const scale=Math.min(short*.5/bitmap.width,short*.35/bitmap.height);
   const dw=bitmap.width*scale,dh=bitmap.height*scale;ctx.drawImage(bitmap,-dw/2,-dh/2,dw,dh);
  }
  ctx.restore();
 }
 if(o.number){
  ctx.save();ctx.globalAlpha=1;ctx.fillStyle='#202020';ctx.font=font(short*.028);ctx.textAlign=o.numberPosition;ctx.textBaseline='bottom';
  const x=o.numberPosition==='left'?w*.06:o.numberPosition==='right'?w*.94:w/2;
  ctx.fillText(numberLabel(number,total,o.numberStyle),x,h-short*.035);ctx.restore();
 }
}
