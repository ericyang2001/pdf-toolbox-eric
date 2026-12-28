import { cp, mkdir, rm, readFile, writeFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve, join } from 'node:path';
const root=resolve(import.meta.dirname,'..');
const out=join(root,'dist');
const modules=join(root,'node_modules');
const sha=b=>createHash('sha256').update(b).digest('hex');
const lock=JSON.parse(await readFile(join(root,'package-lock.json'),'utf8'));
const manifest=[];
await rm(out,{recursive:true,force:true});
await cp(join(root,'src'),out,{recursive:true});
const headerProfile=process.env.PDF_TOOL_BOX_HEADER_PROFILE||'neutral';
if(!['neutral','isolated'].includes(headerProfile))throw Error('Unknown header profile');
if(headerProfile==='isolated')await cp(join(root,'config','isolated-pages.headers'),join(out,'_headers'));
const packageInfo=JSON.parse(await readFile(join(root,'package.json'),'utf8'));
const buildTime=process.env.SOURCE_DATE_EPOCH?new Date(Number(process.env.SOURCE_DATE_EPOCH)*1000):new Date();
const date=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Taipei'}).format(buildTime);
const index=join(out,'index.html');
await writeFile(index,(await readFile(index,'utf8')).replace('__APP_VERSION__',packageInfo.version).replace('__BUILD_DATE__',date));
async function copy(rel,to) {
 const src=join(modules,rel), dst=join(out,'vendor',to);
 await mkdir(resolve(dst,'..'),{recursive:true});
 await cp(src,dst,{recursive:true});
}
const expected={'pdfjs-dist':'6.2.108','pdf-lib':'1.17.1','jszip':'3.10.2'};
for (const [name,v] of Object.entries(expected)){
 const data=JSON.parse(await readFile(join(modules,name,'package.json'),'utf8'));
 if(data.version!==v||lock.packages['node_modules/'+name]?.version!==v) throw Error('版本不符 '+name);
}
const pins=JSON.parse(await readFile(join(root,'docs','browser-pins.json'),'utf8'));
for(const [path,want] of Object.entries(pins)){
 if(sha(await readFile(join(modules,path)))!==want) throw Error('套件檔案雜湊不符 '+path);
}
await copy('pdfjs-dist/legacy/build/pdf.min.mjs','pdfjs/pdf.min.mjs');
await copy('pdfjs-dist/legacy/build/pdf.worker.min.mjs','pdfjs/pdf.worker.min.mjs');
for(const folder of ['cmaps','standard_fonts','wasm','iccs']) await copy('pdfjs-dist/'+folder,'pdfjs/'+folder);
await copy('pdfjs-dist/LICENSE','licenses/pdfjs/LICENSE');
await copy('pdf-lib/dist/pdf-lib.esm.min.js','pdf-lib/pdf-lib.mjs');
await copy('pdf-lib/LICENSE.md','licenses/pdf-lib/LICENSE.md');
for(const [name,filename] of [['@pdf-lib/standard-fonts','LICENSE.md'],['@pdf-lib/upng','LICENSE'],['pako','LICENSE'],['tslib','LICENSE.txt'],['tslib','CopyrightNotice.txt']])await copy(name+'/'+filename,'licenses/'+name+'/'+filename);
await copy('jszip/dist/jszip.min.js','jszip/jszip.min.js');
await copy('jszip/LICENSE.markdown','licenses/jszip/LICENSE.markdown');
for(const [name,file] of [['lie','license.md'],['immediate','LICENSE.txt'],['readable-stream','LICENSE'],['setimmediate','LICENSE.txt'],['inherits','LICENSE'],['core-util-is','LICENSE'],['isarray','README.md'],['process-nextick-args','license.md'],['safe-buffer','LICENSE'],['string_decoder','LICENSE'],['util-deprecate','LICENSE']])await copy(name+'/'+file,'licenses/'+name+'/'+file);
// F2: source copyright and supplementary notices, separate from third-party rights.
await cp(join(root,'COPYRIGHT.md'),join(out,'copyright.txt'));
await cp(join(root,'docs/F/pako-zlib-notice.txt'),join(out,'vendor/licenses/pako/ZLIB-NOTICE.txt'));
await cp(join(root,'docs/F/pdf-lib-bundled-apache-notice.txt'),join(out,'vendor/licenses/pdf-lib/BUNDLED-APACHE-NOTICE.txt'));
await copy('pdfjs-dist/LICENSE','licenses/pdf-lib/APACHE-LICENSE.txt');
// Include every distributed vendor license/resource notice in an explicit local index.
async function noticeFiles(dir){
 const results=[];
 for(const e of await readdir(dir,{withFileTypes:true})){
  const path=join(dir,e.name);
  if(e.isDirectory())results.push(...await noticeFiles(path));
  else if(/^(?:license|copyright|notice|readme|zlib-notice|bundled-apache-notice|apache-license)/i.test(e.name))results.push(path.slice(out.length+1));
 }
 return results;
}
const notices=(await noticeFiles(join(out,'vendor'))).sort();
await writeFile(join(out,'vendor/licenses/NOTICE.txt'),[
 'PDF Tool Box — Third-party notices (V1.0.0)',
 'Project source rights are reserved separately in copyright.txt; third-party rights are unchanged.',
 'PDF.js 6.2.108 (Apache-2.0), pdf-lib 1.17.1 (MIT), JSZip 3.10.2 (MIT option, creation only).',
 'Pako: MIT AND Zlib; the verbatim Zlib notice is distributed separately.',
 'pdf-lib bundle: embedded Microsoft Apache-2.0 notice and complete Apache-2.0 text below.',
 'The following paths are relative to the site root. Individual notices govern their resources.',
 '',...notices,''
].join('\n'));
// ZIP creation uses JSZip's MIT license option.
async function walk(dir){
 for(const e of await readdir(dir,{withFileTypes:true})){
  const p=join(dir,e.name);
  if(e.isDirectory())await walk(p);
  else { const b=await readFile(p);manifest.push({path:p.slice(out.length+1),bytes:b.length,sha256:sha(b)}); }
 }
}
await walk(out);
manifest.sort((a,b)=>a.path.localeCompare(b.path));
await writeFile(join(out,'asset-manifest.json'),JSON.stringify(manifest,null,2)+'\n');
console.log('Built',manifest.length,'static files,',manifest.reduce((n,x)=>n+x.bytes,0),'bytes; no deployment performed.');
