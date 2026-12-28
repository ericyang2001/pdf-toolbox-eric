import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const pkg=JSON.parse(read('package.json')),lock=JSON.parse(read('package-lock.json'));
test('F source copyright reserved; no general OSS permission or package publication',()=>{
 assert.equal(pkg.version,'1.0.0');assert.equal(lock.version,pkg.version);assert.equal(lock.packages[''].version,pkg.version);
 assert.equal(pkg.private,true);assert.equal(pkg.license,'UNLICENSED');assert.equal(lock.packages[''].license,'UNLICENSED');
 assert.match(read('COPYRIGHT.md'),/All rights reserved/);assert.match(read('COPYRIGHT.md'),/Third-party/);
});
test('F direct pins frozen; original module hashes remain locked',()=>{
 assert.deepEqual(pkg.dependencies,{'jszip':'3.10.2','pdf-lib':'1.17.1','pdfjs-dist':'6.2.108'});
 for(const [name,version] of Object.entries(pkg.dependencies))assert.equal(lock.packages['node_modules/'+name].version,version);
 assert.equal(Object.keys(lock.packages).some(n=>/(?:^|\/)fabric$/.test(n)),false);
});
test('F docs and notices local; source copyright not confused with third-party licenses',()=>{
 const app=read('src/app.mjs'),html=read('src/index.html'),build=read('scripts/build.mjs');
 assert.ok(html.includes('id="guide"')&&html.includes('授權資訊')&&!html.includes('開發預覽'));
 assert.match(app,/Android 尚未實機驗收/);assert.match(app,/未執行實機 100 MB/);
 assert.match(app,/Fabric 已移除/);assert.match(app,/無|沒有文件上傳 API/);
 for(const path of ['copyright.txt','NOTICE.txt','ZLIB-NOTICE.txt','BUNDLED-APACHE-NOTICE.txt','APACHE-LICENSE.txt']){
  assert.ok(build.includes(path)&&app.includes(path),path);
 }
 assert.match(read('docs/F/pako-zlib-notice.txt'),/Jean-loup Gailly/);
 assert.match(read('docs/F/pdf-lib-bundled-apache-notice.txt'),/Microsoft Corporation/);
 assert.ok(!existsSync(new URL('../.github/workflows',import.meta.url)));
});
