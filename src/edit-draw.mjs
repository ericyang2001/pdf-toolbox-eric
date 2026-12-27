import {clamp} from './edit-policy.mjs';
export function textLines(ctx,text,maxWidth){
 const lines=[];
 for(const paragraph of text.split('\n')){
  let line='';
  for(const ch of Array.from(paragraph)){
   if(line&&ctx.measureText(line+ch).width>maxWidth){lines.push(line);line=ch;}else line+=ch;
  }
  lines.push(line);
 }
 return lines;
}
function fontSpec(font){return font+'px "Noto Sans CJK TC", "Microsoft JhengHei", "PingFang TC", sans-serif';}
export function textFits(ctx,o,w,h){
 const font=Math.max(1,o.size*Math.min(w,h)/1000);
 ctx.save();ctx.font=fontSpec(font);
 const lines=textLines(ctx,o.text,o.w*w);
 const fits=lines.every(line=>ctx.measureText(line).width<=o.w*w+.1)&&lines.length*font*1.3<=o.h*h+.1;
 ctx.restore();return fits;
}
export function drawObject(ctx,o,w,h,images){
 const x=o.x*w,y=o.y*h,bw=o.w*w,bh=o.h*h,unit=Math.min(w,h)/1000;
 ctx.save();
 ctx.globalAlpha=o.kind==='highlight'?Math.min(.55,o.opacity):o.opacity;
 ctx.fillStyle=o.color;ctx.strokeStyle=o.color;ctx.lineWidth=Math.max(.6,o.size*unit/5);
 ctx.lineCap='round';ctx.lineJoin='round';
 if(o.kind==='highlight')ctx.fillRect(x,y,bw,bh);
 else if(o.kind==='rect')ctx.strokeRect(x,y,bw,bh);
 else if(o.kind==='ellipse'){ctx.beginPath();ctx.ellipse(x+bw/2,y+bh/2,bw/2,bh/2,0,0,Math.PI*2);ctx.stroke();}
 else if(o.kind==='pen'){
  ctx.beginPath();o.points.forEach((p,i)=>{const xx=x+p.x*bw,yy=y+p.y*bh;i?ctx.lineTo(xx,yy):ctx.moveTo(xx,yy);});ctx.stroke();
 }else if(o.kind==='image'){
  const im=images.get(o.imageId)?.bitmap;if(im)ctx.drawImage(im,x,y,bw,bh);
 }else if(o.kind==='text'){
  const font=Math.max(1,o.size*unit);ctx.font=fontSpec(font);ctx.textBaseline='top';
  ctx.beginPath();ctx.rect(x,y,bw,bh);ctx.clip();
  const lines=textLines(ctx,o.text,bw);
  lines.forEach((line,i)=>{if(i*font*1.3<bh)ctx.fillText(line,x,y+i*font*1.3);});
 }
 ctx.restore();
}
export function paint(canvas,objects,images,{selected=null,draft=null}={}){
 const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
 if(!ctx||!w||!h)return;
 ctx.clearRect(0,0,w,h);for(const o of objects)drawObject(ctx,o,w,h,images);
 if(draft)drawObject(ctx,draft,w,h,images);
 const o=objects.find(o=>o.id===selected);
 if(o){
  const x=o.x*w,y=o.y*h,bw=o.w*w,bh=o.h*h;
  ctx.save();ctx.lineWidth=Math.max(1,w/600);ctx.strokeStyle='#08785e';ctx.setLineDash([6,4]);ctx.strokeRect(x,y,bw,bh);ctx.setLineDash([]);
  const s=clamp(w/65,7,18);ctx.fillStyle='#08785e';ctx.fillRect(x+bw-s/2,y+bh-s/2,s,s);ctx.restore();
 }
}
