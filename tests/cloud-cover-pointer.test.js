'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const source=fs.readFileSync(path.join(__dirname,'..','js/26-cloud-sync.js'),'utf8');
const start=source.indexOf('  function validateCoverRevision(');
const end=source.indexOf('  function validateStorageListPage(',start);
assert.ok(start>=0&&end>start,'cover pointer helpers exist');

const accountId='123e4567-e89b-12d3-a456-426614174000';
const key='Manga|Pointer';
const fingerprint='sha256:'+'a'.repeat(64);
const otherFingerprint='sha256:'+'b'.repeat(64);
const encode=value=>Buffer.from(value,'utf8').toString('hex');
const decode=value=>Buffer.from(value,'hex').toString('utf8');

function harness({initial=[],patchConflict=false,insertConflict=false,invalidSaved=false}={}){
  let rows=initial.map(row=>structuredClone(row));
  const requests=[];
  const context={
    enc:encode,dec:decode,Array,Number,String,Object,Error,Math,Map,Set,Promise,
    call:async(url,options={})=>{
      const method=options.method||'GET';
      requests.push({url,method,body:options.body,prefer:options.prefer});
      if(method==='GET')return rows.map(row=>structuredClone(row));
      if(method==='PATCH'){
        if(patchConflict){
          rows=[{path:rows[0].path,data:{...options.body.data,revision:2,fingerprint:otherFingerprint,objectPath:accountId+'/'+encode(key)+'/2-'+'b'.repeat(64)+'.bin'},updated_at:'2026-12-22T19:00:00.000Z'}];
          return [];
        }
        const saved={path:rows[0].path,data:options.body.data,updated_at:'2026-12-22T19:00:00.000Z'};
        rows=[saved];
        return [invalidSaved?{...saved,data:{...saved.data,revision:99}}:structuredClone(saved)];
      }
      if(method==='POST'){
        if(insertConflict){
          rows=[{path:options.body.path,data:{version:1,key,revision:1,fingerprint:otherFingerprint,objectPath:accountId+'/'+encode(key)+'/1-'+'b'.repeat(64)+'.bin'},updated_at:'2026-12-22T19:00:00.000Z'}];
          return [];
        }
        const saved={...structuredClone(options.body),updated_at:'2026-12-22T19:00:00.000Z'};
        rows=[saved];
        return [invalidSaved?{...saved,data:{...saved.data,revision:99}}:structuredClone(saved)];
      }
      throw new Error('Unexpected mock request: '+method+' '+url);
    }
  };
  vm.runInNewContext(source.slice(start,end)+';globalThis.api={coverObjectPath,validateCoverState,createCoverStateTransition,writeCoverState};',context);
  return {api:context.api,requests,rows:()=>rows};
}

const initialState=()=>({
  path:'cover-state/'+encode(key),
  data:{version:1,key,revision:1,fingerprint,objectPath:accountId+'/'+encode(key)+'/1-'+'a'.repeat(64)+'.bin'},
  updated_at:'2026-12-22T12:00:00.000Z'
});

test('first cover pointer is inserted with a per-user immutable object reference',async()=>{
  const h=harness();
  const saved=await h.api.writeCoverState(key,0,fingerprint,accountId,'token');
  assert.equal(saved.revision,1);
  assert.equal(saved.objectPath,accountId+'/'+encode(key)+'/1-'+'a'.repeat(64)+'.bin');
  const post=h.requests.find(x=>x.method==='POST');
  assert.ok(post);
  assert.match(post.url,/on_conflict=user_id,path/);
  assert.match(post.prefer,/resolution=ignore-duplicates/);
});

test('existing cover pointer advances with revision and updated_at compare-and-swap filters',async()=>{
  const h=harness({initial:[initialState()]});
  const saved=await h.api.writeCoverState(key,1,otherFingerprint,accountId,'token');
  assert.equal(saved.revision,2);
  assert.equal(saved.fingerprint,otherFingerprint);
  const patch=h.requests.find(x=>x.method==='PATCH');
  assert.ok(patch);
  assert.match(patch.url,/updated_at=eq.2026-12-22T12%3A00%3A00.000Z/);
  assert.match(decodeURIComponent(patch.url),/data->>revision=eq.1/);
});

test('stale cover writer is rejected before any pointer mutation',async()=>{
  const h=harness({initial:[initialState()]});
  await assert.rejects(h.api.writeCoverState(key,0,otherFingerprint,accountId,'token'),/outdated image revision/);
  assert.equal(h.requests.some(x=>x.method==='PATCH'||x.method==='POST'),false);
});

test('zero-row pointer CAS re-reads the winner and refuses to overwrite it',async()=>{
  const h=harness({initial:[initialState()],patchConflict:true});
  await assert.rejects(h.api.writeCoverState(key,1,otherFingerprint,accountId,'token'),/another device published a newer image/);
  assert.equal(h.requests.filter(x=>x.method==='GET').length,2);
  assert.equal(h.rows()[0].data.revision,2);
  assert.equal(h.rows()[0].data.fingerprint,otherFingerprint);
});

test('concurrent first-pointer insert is re-read and treated as a conflict',async()=>{
  const h=harness({insertConflict:true});
  await assert.rejects(h.api.writeCoverState(key,0,fingerprint,accountId,'token'),/another device published a newer image/);
  assert.equal(h.requests.filter(x=>x.method==='POST').length,1);
  assert.equal(h.requests.filter(x=>x.method==='GET').length,2);
  assert.equal(h.rows()[0].data.fingerprint,otherFingerprint);
});

test('pointer writes reject a server response that does not match the requested revision',async()=>{
  const h=harness({invalidSaved:true});
  await assert.rejects(h.api.writeCoverState(key,0,fingerprint,accountId,'token'),/immutable object path|saved pointer did not match/);
});
