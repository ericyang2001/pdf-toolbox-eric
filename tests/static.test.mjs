import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const html=read('src/index.html'), app=read('src/app.mjs'), engine=read('src/pdf-engine.mjs');
test('CSP denies external scripts, objects, forms and frames',()=>{
 for(const rule of ["default-src 'none'","script-src 'self' 'wasm-unsafe-eval'","form-action 'none'","frame-src 'none'","object-src 'none'","worker-src 'self'","connect-src 'self'"])assert.ok(html.includes(rule));
 assert.ok(!html.includes("'unsafe-eval'"));
});
test('no inline event handlers or remote script/link resources',()=>{
 assert.ok(!/\son\w+\s*=\s*["']/i.test(html));
 assert.ok(!/(?:href|src)=["'](?:https?:|\/\/)/i.test(html));
});
test('application has no document network or persistent storage API calls',()=>{
 for(const code of [app,engine])assert.ok(!/\b(?:fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon|localStorage\.setItem|sessionStorage\.setItem|indexedDB\.open|caches\.open)\s*\(/.test(code));
});
test('engine explicitly disables scripting annotations and HTML viewer',()=>{
 for(const setting of ['enableScripting:false','isEvalSupported:false','enableXfa:false','AnnotationMode.DISABLE'])assert.ok(engine.includes(setting));
 assert.ok(!/import.*(?:viewer|sandbox)/.test(engine));
});
test('user controlled names use textContent and not innerHTML',()=>{
 assert.ok(app.includes('name.textContent=entry.file.name'));
 assert.ok(!app.includes('innerHTML'));
});
test('no deployment workflow or service worker',()=>{
 assert.ok(!existsSync(new URL('../.github/workflows',import.meta.url)));
 assert.ok(!/serviceWorker\.register/.test(app));
});
