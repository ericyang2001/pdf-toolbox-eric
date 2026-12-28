// F3 regression, generated synthetic entry names/bytes only; no ZIP extraction.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {checkZipEntries} from '../src/document-policy.mjs';
const blob=new Blob(['synthetic']);
const entry=name=>({name,blob});
test('F ZIP rejects backslash, absolute, alternate separator and dot entry names',()=>{
 for(const name of ['../file.pdf','..\\file.pdf','/file.pdf','C:\\file.pdf','\\\\host\\file.pdf','PDF-Tool-Box-/file.pdf','PDF-Tool-Box-\\file.pdf','PDF-Tool-Box-..pdf','PDF-Tool-Box-a/b.png','PDF-Tool-Box-a\\b.jpg','PDF-Tool-Box-%2e.pdf','PDF-Tool-Box-／a.pdf'])
  assert.throws(()=>checkZipEntries([entry(name)]),undefined,name);
});
test('F ZIP allows fixed generated PDF and image names, denies duplicates',()=>{
 for(const name of ['PDF-Tool-Box.pdf','PDF-Tool-Box-01.pdf','PDF-Tool-Box-page-0001.png','PDF-Tool-Box-page-0010.jpg'])
  assert.equal(checkZipEntries([entry(name)]),blob.size);
 assert.throws(()=>checkZipEntries([entry('PDF-Tool-Box-01.pdf'),entry('PDF-Tool-Box-01.pdf')]));
});
test('F ZIP app modules have no archive-load or extract calls and worker has guarded generation',()=>{
 const files=readdirSync(new URL('../src/',import.meta.url)).filter(x=>x.endsWith('.mjs'));
 for(const name of files)assert.doesNotMatch(readFileSync(new URL('../src/'+name,import.meta.url),'utf8'),/\bloadAsync\s*\(/,name);
 const worker=readFileSync(new URL('../src/zip-worker.mjs',import.meta.url),'utf8');
 assert.ok(worker.indexOf('checkZipEntries(entries)')<worker.indexOf('zip.file('));
 assert.match(worker,/zip\.generateAsync\(/);
 assert.match(worker,/createFolders:false/);
 const client=readFileSync(new URL('../src/zip-client.mjs',import.meta.url),'utf8');
 assert.ok(client.indexOf('checkZipEntries(entries)')<client.indexOf('new Worker('));
});
