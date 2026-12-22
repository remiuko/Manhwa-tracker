'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const source=fs.readFileSync(path.join(__dirname,'..','js/26-cloud-sync.js'),'utf8');

test('cloud cover download validator rejects missing and malformed image records',()=>{
  const start=source.indexOf('  function validateDownloadedCover(value,key){');
  const end=source.indexOf('\\n  async function covers(t,id){',start);
  assert.ok(start>=0&&end>start,'download validator exists');
  const context={};
  vm.runInNewContext(source.slice(start,end)+';globalThis.validate=validateDownloadedCover;',context);
  const valid={d:'data:image/png;base64,AA=='};
  assert.equal(context.validate(valid,'cover-a'),valid);
  for(const value of [null,undefined,[],{},'data:image/png;base64,AA==',{d:'not-an-image'},{d:''}])
    assert.throws(()=>context.validate(value,'cover-a'),/missing or invalid/);
});

test('cloud cover downloads are staged before one IndexedDB write transaction',()=>{
  const start=source.indexOf('  async function covers(t,id){');
  const end=source.indexOf('\\n\\n  async function sync(manual)',start);
  assert.ok(start>=0&&end>start,'cloud cover synchroniser exists');
  const fn=source.slice(start,end);
  const stage=fn.indexOf('const downloads=[]');
  const append=fn.indexOf('downloads.push([k,validateDownloadedCover(value,k)])');
  const commit=fn.indexOf("await run('readwrite',o=>{");
  assert.ok(stage>=0&&append>stage&&commit>append,'downloads are staged, validated, then committed');
  assert.equal((fn.match(/run\\('readwrite'/g)||[]).length,1,'only one local write transaction is used for the download batch');
  assert.match(fn,/downloads\\.forEach\\(\\(\\[key,value\\]\\)=>\\{last=o\\.put\\(value,COV\\+key\\)\\}\\)/);
  assert.match(fn,/return downloads\\.length;/);
});
