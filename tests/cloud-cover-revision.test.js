'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const source=fs.readFileSync(path.join(__dirname,'..','js/26-cloud-sync.js'),'utf8');
const start=source.indexOf('  function validateCoverRevision(value){');
const end=source.indexOf('  function validateStorageListPage(',start);
assert.ok(start>=0&&end>start,'cover revision helpers exist');
const context={validateDownloadedCover(value){if(!value||typeof value.d!=='string'||!value.d.startsWith('data:image/'))throw new Error('Cloud cover is missing or invalid');return value;},pack:async()=>({arrayBuffer:async()=>Uint8Array.from([9,8,7]).buffer}),crypto:{subtle:{digest:async(algorithm,bytes)=>{
  assert.equal(algorithm,'SHA-256');
  assert.deepEqual(Array.from(new Uint8Array(bytes)),[9,8,7],'fingerprint must hash the exact packed Storage bytes');
  return Uint8Array.from({length:32},(_,i)=>i).buffer;
}}},TextEncoder,Uint8Array,Array,Number,String,Object,Error,Math};
vm.runInNewContext(source.slice(start,end)+';globalThis.api={validateCoverRevision,fingerprintCover,planCoverRevision};',context);
const api=context.api;
const meta=(revision,fingerprint)=>({version:1,revision,fingerprint:'sha256:'+fingerprint.repeat(64).slice(0,64)});

test('cover revision metadata rejects unsupported or malformed records',()=>{
  assert.deepEqual({...api.validateCoverRevision(meta(2,'a'))},{version:1,revision:2,fingerprint:'sha256:'+'a'.repeat(64)});
  for(const value of [null,{},meta(0,'a'),meta(1,'z'),{...meta(1,'a'),version:2}])
    assert.throws(()=>api.validateCoverRevision(value),/metadata is invalid/);
});

test('cover fingerprints hash packed Storage bytes with SHA-256 and produce a stable lowercase digest',async()=>{
  const result=await api.fingerprintCover({d:'data:image/png;base64,AA=='});
  assert.equal(result,'sha256:'+Array.from({length:32},(_,i)=>i.toString(16).padStart(2,'0')).join(''));
  await assert.rejects(api.fingerprintCover({d:'not-image'}),/missing or invalid/);
});

test('cover revision planner skips identical content without transferring image bytes',()=>{
  const a=meta(1,'a');
  assert.deepEqual({...api.planCoverRevision(a,a,a)},{action:'same',revision:1});
});

test('cover revision planner uploads a local-only change and downloads a remote-only change',()=>{
  const base=meta(1,'a');
  assert.equal(api.planCoverRevision(meta(2,'b'),base,base).action,'upload');
  assert.equal(api.planCoverRevision(base,meta(2,'c'),base).action,'download');
});

test('cover revision planner preserves concurrent divergent edits as a conflict',()=>{
  const base=meta(1,'a');
  assert.equal(api.planCoverRevision(meta(2,'b'),meta(2,'c'),base).action,'conflict');
});

test('cover revision planner recognises concurrent identical edits as converged',()=>{
  const base=meta(1,'a'),same=meta(2,'b');
  assert.equal(api.planCoverRevision(same,same,base).action,'same');
});

test('legacy image records require byte verification when metadata is absent or disagrees',()=>{
  assert.equal(api.planCoverRevision(meta(1,'a'),meta(1,'b'),null).action,'verify-bytes');
  assert.equal(api.planCoverRevision(meta(1,'a'),meta(1,'b'),meta(1,'c')).action,'conflict');
  assert.equal(api.planCoverRevision(null,null,null).action,'missing');
});

test('revision numbers alone never choose a winner for concurrent edits',()=>{
  const base=meta(1,'a');
  assert.equal(api.planCoverRevision(meta(99,'b'),meta(2,'c'),base).action,'conflict');
  assert.equal(api.planCoverRevision(meta(2,'a'),meta(50,'c'),base).action,'download');
});

test('revision planner fails closed when the recorded baseline is malformed',()=>{
  assert.throws(()=>api.planCoverRevision(meta(2,'b'),meta(1,'a'),{version:1,revision:0,fingerprint:'sha256:'+'a'.repeat(64)}),/metadata is invalid/);
});
