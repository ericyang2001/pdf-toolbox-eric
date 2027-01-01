import test from 'node:test';
import assert from 'node:assert/strict';
import {photoInputHeader,photoDecodeInput,photoBitmapMatches,photoOrientation,imageInputBudget,checkRasterImages,imageCanvasSize} from '../src/document-policy.mjs';
import {imageHeader} from '../src/edit-policy.mjs';
import {createDocumentCore} from '../src/document-core.mjs';
import * as lib from 'pdf-lib';
import {readFileSync} from 'node:fs';

// Synthetic container headers only; full bitstream decoding is covered in the
// browser test with independently encoded images.
const u24=n=>[n&255,(n>>>8)&255,(n>>>16)&255];
const ascii=s=>Buffer.from(s,'ascii');
const chunk=(name,data)=>{
 const n=Buffer.alloc(4);n.writeUInt32LE(data.length);
 return Buffer.concat([ascii(name),n,Buffer.from(data),...(data.length%2?[Buffer.alloc(1)]:[])]);
};
const riff=(...chunks)=>{
 const payload=Buffer.concat([ascii('WEBP'),...chunks]),n=Buffer.alloc(4);n.writeUInt32LE(payload.length);
 return new Uint8Array(Buffer.concat([ascii('RIFF'),n,payload]));
};
const vp8=(w,h)=>chunk('VP8 ',[0x30,0,0,0x9d,1,0x2a,w&255,w>>>8,h&255,h>>>8,0]);
const vp8l=(w,h,alpha=false,version=0)=>{
 const b=Buffer.alloc(6);b[0]=0x2f;b.writeUInt32LE(((w-1)|((h-1)<<14)|(alpha?1<<28:0)|(version<<29))>>>0,1);
 return chunk('VP8L',b);
};
const vp8x=(w,h,flags=0)=>chunk('VP8X',[flags,0,0,0,...u24(w-1),...u24(h-1)]);
const meta=(w,h,orientation=1)=>({width:w,height:h,type:'image/webp',orientation});
const exif=(orientation=1,little=true,prefix=false)=>{
 const b=Buffer.alloc(26);if(little){
  b.write('II');b.writeUInt16LE(42,2);b.writeUInt32LE(8,4);b.writeUInt16LE(1,8);b.writeUInt16LE(0x112,10);b.writeUInt16LE(3,12);b.writeUInt32LE(1,14);b.writeUInt16LE(orientation,18);
 }else{
  b.write('MM');b.writeUInt16BE(42,2);b.writeUInt32BE(8,4);b.writeUInt16BE(1,8);b.writeUInt16BE(0x112,10);b.writeUInt16BE(3,12);b.writeUInt32BE(1,14);b.writeUInt16BE(orientation,18);
 }
 return prefix?Buffer.concat([ascii('Exif\0\0'),b]):b;
};
const bad=(b,pattern=/WebP|1,600 萬像素|10 MB/)=>assert.throws(()=>photoInputHeader(b),pattern);
const mutate=(b,fn)=>{const copy=b.slice();fn(copy,new DataView(copy.buffer));return copy;};
const png=Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR6kAAAAASUVORK5CYII=','base64'));
const lossy=riff(vp8(1083,1536)),lossless=riff(vp8l(1083,1536));
test('WebP VP8 still dimensions from binary, not MIME or filename',()=>assert.deepEqual(photoInputHeader(lossy),meta(1083,1536)));
test('WebP VP8L still dimensions',()=>assert.deepEqual(photoInputHeader(lossless),meta(1083,1536)));
test('WebP VP8L alpha flag and extended transparent VP8',()=>{
 assert.deepEqual(photoInputHeader(riff(vp8l(64,32,true))),meta(64,32));
 assert.deepEqual(photoInputHeader(riff(vp8x(64,32,16),chunk('ALPH',[1,0]),vp8(64,32))),meta(64,32));
});
test('WebP extended ICC, EXIF and XMP flags plus matching dimensions',()=>{
 assert.deepEqual(photoInputHeader(riff(vp8x(64,32,44),chunk('ICCP',[1]),vp8l(64,32),chunk('EXIF',exif(6)),chunk('XMP ',[1]))),meta(64,32,6));
});
test('WebP non-zero byte offset',()=>{
 const b=new Uint8Array(lossy.length+5);b.set(lossy,3);assert.deepEqual(photoInputHeader(b.subarray(3,3+lossy.length)),meta(1083,1536));
});
test('WebP truncated RIFF, trailing data, invalid length, invalid signature',()=>{
 for(const n of [4,8,11,12,19,lossy.length-1])bad(lossy.slice(0,n));
 const tail=new Uint8Array(lossy.length+1);tail.set(lossy);bad(tail);
 bad(mutate(lossy,(_,d)=>d.setUint32(4,0xffffffff,true)));
 bad(mutate(lossy,b=>b[8]=0));
});
test('WebP overflowing or truncated chunks and invalid pad',()=>{
 bad(mutate(lossy,(_,d)=>d.setUint32(16,0xffffffff,true)));
 bad(mutate(lossy,(_,d)=>d.setUint32(16,0,true)));
 bad(mutate(lossy,b=>b[b.length-1]=1));
});
test('WebP animation flag, ANIM and ANMF are rejected',()=>{
 bad(riff(vp8x(64,32,2),vp8(64,32)),/動畫/);
 bad(riff(vp8x(64,32),chunk('ANIM',[1]),vp8(64,32)),/動畫/);
 bad(riff(vp8x(64,32),chunk('ANMF',[1]),vp8(64,32)),/動畫/);
});
test('WebP duplicate frames, extended header after frame, missing frame',()=>{
 for(const b of [riff(vp8(64,32),vp8l(64,32)),riff(vp8(64,32),vp8x(64,32)),riff(vp8x(64,32)),riff(vp8x(64,32),vp8x(64,32),vp8(64,32))])bad(b);
});
test('WebP unsupported chunks and duplicate metadata',()=>{
 bad(riff(vp8x(64,32),vp8(64,32),chunk('JUNK',[1])));
 bad(riff(vp8x(64,32,8),vp8(64,32),chunk('EXIF',exif()),chunk('EXIF',exif())));
});
test('WebP inconsistent feature bits, reserved fields and color profile order',()=>{
 for(const b of [riff(vp8x(64,32,8),vp8(64,32)),riff(vp8x(64,32),vp8(64,32),chunk('EXIF',[1])),
  riff(vp8x(64,32,16),vp8(64,32)),riff(vp8x(64,32,0x80),vp8(64,32)),
  riff(vp8x(64,32,32),vp8(64,32),chunk('ICCP',[1])),
  riff(chunk('VP8X',[0,1,0,0,...u24(63),...u24(31)]),vp8(64,32))])bad(b);
});
test('WebP invalid VP8 sync, non-keyframe, version, scaling, partition length',()=>{
 for(const [i,x] of [[20,0x31],[20,0x3e],[20,0],[23,0],[27,0x80],[20,0xf0]])bad(mutate(lossy,b=>b[i]=x));
});
test('WebP invalid VP8L signature and version',()=>{
 bad(mutate(lossless,b=>b[20]=0));bad(riff(vp8l(64,32,false,1)));
});
test('WebP invalid alpha record, compressed flag and raw alpha length',()=>{
 for(const b of [riff(vp8x(64,32,16),chunk('ALPH',[2,0]),vp8(64,32)),
  riff(vp8x(64,32,16),chunk('ALPH',[0,0]),vp8(64,32)),
  riff(vp8x(64,32,16),chunk('ALPH',[1,0]),vp8l(64,32,true)),
  riff(vp8x(64,32,16),vp8(64,32),chunk('ALPH',[1,0]))])bad(b);
});
test('WebP exact 16 MP accepted and one-row greater rejected',()=>{
 assert.deepEqual(photoInputHeader(riff(vp8l(4000,4000))),meta(4000,4000));
 bad(riff(vp8l(4000,4001)),/1,600 萬像素/);
});
test('WebP 8192 px boundary and 8193 px, zero VP8 side, oversized VP8X',()=>{
 assert.deepEqual(photoInputHeader(riff(vp8l(8192,1))),meta(8192,1));
 bad(riff(vp8l(8193,1)),/8192/);bad(riff(vp8(0,1)),/8192/);
 bad(riff(vp8x(100000,1),vp8(64,32)),/8192/);
});
test('WebP VP8X canvas must equal actual primary bitstream dimensions',()=>bad(riff(vp8x(64,32),vp8(32,64))));
test('WebP rechecks input byte/count/aggregate limits before decode',()=>{
 assert.throws(()=>photoInputHeader(new Uint8Array(10_000_001)),/10 MB/);
 assert.throws(()=>photoInputHeader(new Uint8Array()),/10 MB/);
 assert.doesNotThrow(()=>imageInputBudget([],Array(10).fill({size:10_000_000})));
 assert.throws(()=>imageInputBudget([],Array(11).fill({size:10_000_000})),/100 MB/);
 assert.throws(()=>imageInputBudget([],Array(51).fill({size:1})),/50/);
});
test('WebP strict raw postdecode shape even for Exif-rotated source',()=>{
 assert.equal(photoBitmapMatches(meta(64,32),64,32),true);
 assert.equal(photoBitmapMatches(meta(64,32),32,64),false);
 assert.equal(photoBitmapMatches(meta(64,32),128,16),false);
 assert.equal(photoBitmapMatches(meta(64,32,6),64,32),true);
 assert.equal(photoBitmapMatches(meta(64,32,6),32,64),false);
 assert.equal(photoBitmapMatches(meta(64,32,6),128,16),false);
});
test('WebP EXIF TIFF little/big endian, optional prefix and orientations 1–8',()=>{
 for(let o=1;o<=8;o++)for(const le of [true,false])for(const prefix of [true,false])
  assert.deepEqual(photoInputHeader(riff(vp8x(64,32,8),vp8(64,32),chunk('EXIF',exif(o,le,prefix)))),meta(64,32,o));
});
test('WebP malformed EXIF IFD, offset, orientation type/count/value rejected',()=>{
 const wrap=b=>riff(vp8x(64,32,8),vp8(64,32),chunk('EXIF',b));
 for(const b of [Buffer.from([1]),exif(0),exif(9),exif().subarray(0,21),
  mutate(new Uint8Array(exif()),(_,d)=>d.setUint32(4,0xffffffff,true)),
  mutate(new Uint8Array(exif()),(_,d)=>d.setUint16(8,257,true)),
  mutate(new Uint8Array(exif()),(_,d)=>d.setUint16(12,4,true)),
  mutate(new Uint8Array(exif()),(_,d)=>d.setUint32(14,2,true))])bad(wrap(b));
});
test('WebP decoder input strips EXIF/XMP and updates RIFF flags/length, keeps ICC and original bytes',async()=>{
 const original=riff(vp8x(64,32,44),chunk('ICCP',[1]),vp8l(64,32),chunk('EXIF',exif(6)),chunk('XMP ',[1]));
 const before=original.slice(),prepared=photoDecodeInput(original);
 assert.deepEqual(prepared.meta,meta(64,32,6));
 const decoded=new Uint8Array(await prepared.blob.arrayBuffer());
 assert.deepEqual(decoded,riff(vp8x(64,32,32),chunk('ICCP',[1]),vp8l(64,32)));
 assert.deepEqual(photoInputHeader(decoded),meta(64,32));
 assert.deepEqual(original,before);
});
test('WebP all eight EXIF canvas orientations map source corners within exact destination bounds',()=>{
 const expected=[[1,0,0,1,0,0],[-1,0,0,1,64,0],[-1,0,0,-1,64,32],[1,0,0,-1,0,32],
  [0,1,1,0,0,0],[0,1,-1,0,32,0],[0,-1,-1,0,32,64],[0,-1,1,0,0,64]];
 for(let o=1;o<=8;o++){
  const l=photoOrientation(64,32,o);assert.deepEqual(l.matrix,expected[o-1]);
  assert.deepEqual([l.width,l.height],o>=5?[32,64]:[64,32]);
  const [a,b,c,d,e,f]=l.matrix;
  for(const [x,y] of [[0,0],[64,0],[0,32],[64,32]]){
   const q=[a*x+c*y+e,b*x+d*y+f];assert.ok(q[0]>=0&&q[0]<=l.width&&q[1]>=0&&q[1]<=l.height);
  }
 }
 assert.throws(()=>photoOrientation(64,32,9),/方向/);
});
test('WebP image-to-PDF normalization preserves existing raster bound',()=>{
 const s=imageCanvasSize(4000,4000);assert.ok(s.width*s.height<=5_000_000&&s.width<=3000&&s.height<=3000);
 const p=imageCanvasSize(1083,1536);assert.deepEqual(p,{scale:1,width:1083,height:1536});
});
test('PNG/JPEG legacy input and raster worker remain unchanged; raw WebP excluded',async()=>{
 assert.deepEqual(photoInputHeader(png),imageHeader(png));
 const jpeg=new Uint8Array(30);jpeg.set([255,216,255,192,0,17,8,0,100,0,200,3]);
 assert.deepEqual(photoInputHeader(jpeg),imageHeader(jpeg));
 assert.throws(()=>imageHeader(lossy),/PNG 或 JPEG/);
 assert.throws(()=>checkRasterImages([{bytes:lossy}]),/PNG 或 JPEG/);
 await assert.rejects(createDocumentCore(lib).createImagesPdf([{bytes:lossy}],'a4'),/PNG 或 JPEG/);
});
test('WebP file picker opt-in only and user guide accurately says static WebP',()=>{
 const html=readFileSync(new URL('../src/index.html',import.meta.url),'utf8');
 assert.match(html,/id="dt-images" accept="[^"]*\.webp[^"]*image\/webp/);
 for(const id of ['ed-image-file','dt-mark-image'])assert.doesNotMatch(html.match(new RegExp('id="'+id+'" accept="([^"]+)"'))[1],/webp/i);
 assert.match(html,/靜態 WebP/);
});
