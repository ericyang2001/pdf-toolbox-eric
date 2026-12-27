import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {withDeadline,PDF_TASK_TIMEOUT_MS} from '../src/task-deadline.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('120-second async deadline resolves successful work',async()=>{
 assert.equal(PDF_TASK_TIMEOUT_MS,120000);let stop=0;
 assert.equal(await withDeadline(Promise.resolve(42),()=>stop++,{ms:100}),42);assert.equal(stop,0);
});
test('deadline rejects pending work and invokes cancellation exactly once',async()=>{
 let stop=0;await assert.rejects(withDeadline(new Promise(()=>{}),()=>{stop++;return Promise.reject(Error('cancel error'));},{ms:15}),/逾時/);assert.equal(stop,1);
});
test('deadline preserves original failure and does not cancel settled task',async()=>{
 let stop=0;await assert.rejects(withDeadline(Promise.reject(Error('original')),()=>stop++,{ms:100}),/original/);assert.equal(stop,0);
});
test('headers and meta CSP use same baseline; frame-ancestors only in header',()=>{
 const headers=read('config/isolated-pages.headers'),html=read('src/index.html');
 const meta=html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)[1];
 assert.ok(headers.includes('Content-Security-Policy: '+meta+"; frame-ancestors 'none'"));
 for(const h of ['X-Content-Type-Options: nosniff','X-Frame-Options: DENY','Referrer-Policy: no-referrer','Cross-Origin-Resource-Policy: same-origin','Cross-Origin-Opener-Policy: same-origin'])assert.ok(headers.includes(h));
 assert.ok(!meta.includes('frame-ancestors'));
});
test('bootstrap defers file access without registering or unregistering workers',()=>{
 const html=read('src/index.html'),b=read('src/bootstrap.mjs');
 assert.ok(html.includes('id="main" hidden inert'));assert.ok(html.includes('src="./bootstrap.mjs"'));
 for(const s of ['window.top!==window.self','window.opener','window.isSecureContext','sw.getRegistration(location.href)','controllerchange','pdf-toolbox-security-block'])assert.ok(b.includes(s));
 assert.ok(!/\.register\(|\.unregister\(/.test(b));
});
test('first-party JS avoids transmission and persistent data writes',()=>{
 for(const f of readdirSync(new URL('../src/',import.meta.url)).filter(x=>x.endsWith('.mjs'))){
  const code=read('src/'+f);
  assert.ok(!/\b(?:fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon|localStorage\.setItem|sessionStorage\.setItem|indexedDB\.open|caches\.open)\s*\(/.test(code),f);
 }
});
