'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {webcrypto}=require('node:crypto');

const source=fs.readFileSync(path.join(__dirname,'..','js/26-cloud-sync.js'),'utf8');
const start=source.indexOf('  function validateCoverRevision(');
const end=source.indexOf('  function validateStorageListPage(',start);
assert.ok(start>=0&&end>start,'immutable upload helpers exist');

const accountId='123e4567-e89b-12d3-a456-426614174000';
const key='Manga|Immutable';
const encode=value=>Buffer.from(value,'utf8').toString('hex');

function harness({seed=[],failUpload=false,corruptAfterUpload=false}={}){
  const objects=new Map(seed);
  const uploads=[];
  const context={
    enc:value=>encode(value),dec:value=>Buffer.from(value,'hex').toString('utf8'),
    validateDownloadedCover(value){if(!value||typeof value.d!=='string'||!value.d.startsWith('data:image/'))throw new Error('Cloud cover is missing or invalid');return value;},
    pack:async value=>new Blob([value.d],{type:'image/png'}),
    unpack:async blob=>({d:'data:image/png;base64,'+Buffer.from(await blob.text()).toString('base64')}),
    file:async(path,token,options={})=>{
      if(options.method==='POST'){
        uploads.push({path,body:options.body});
        if(failUpload)throw new Error('simulated upload network failure');
        if(objects.has(path))throw new Error('409 Asset Already Exists');
        objects.set(path,corruptAfterUpload?new Blob(['tampered'],{type:'image/png'}):options.body);
        return {ok:true};
      }
      const objectKey='covers/'+path.slice('authenticated/covers/'.length);
      if(!objects.has(objectKey))throw new Error('404 object not found');
      return {blob:async()=>objects.get(objectKey)};
    },
    crypto:webcrypto,Uint8Array,Array,Number,String,Object,Error,Math,Promise,Blob,Map,Set
  };
  vm.runInNewContext(source.slice(start,end)+';globalThis.api={fingerprintBlob,fingerprintCover,coverObjectPath,uploadImmutableCover,downloadImmutableCover};',context);
  return {api:context.api,objects,uploads};
}

test('immutable upload uses a new revision path and verifies the stored bytes before returning',async()=>{
  const h=harness();
  const result=await h.api.uploadImmutableCover(key,{d:'data:image/png;base64,QUJD'},0,accountId,'token');
  assert.equal(result.revision,1);
  assert.equal(result.alreadyPresent,false);
  assert.equal(result.objectPath,accountId+'/'+encode(key)+'/1-'+result.fingerprint.slice(7)+'.bin');
  assert.equal(h.objects.size,1);
  assert.equal(h.uploads.length,1);
  assert.equal(h.uploads[0].path,'covers/'+result.objectPath);
});

test('retry after an earlier successful upload reuses the immutable object only after verifying its hash',async()=>{
  const h=harness();
  const value={d:'data:image/png;base64,QUJD'};
  const first=await h.api.uploadImmutableCover(key,value,0,accountId,'token');
  const retry=await h.api.uploadImmutableCover(key,value,0,accountId,'token');
  assert.equal(retry.objectPath,first.objectPath);
  assert.equal(retry.fingerprint,first.fingerprint);
  assert.equal(retry.alreadyPresent,true);
  assert.equal(h.objects.size,1);
});

test('different offline edits produce different immutable paths even at the same proposed revision',async()=>{
  const h=harness();
  const a=await h.api.uploadImmutableCover(key,{d:'data:image/png;base64,QUJD'},0,accountId,'token');
  const b=await h.api.uploadImmutableCover(key,{d:'data:image/png;base64,REVG'},0,accountId,'token');
  assert.equal(a.revision,1);
  assert.equal(b.revision,1);
  assert.notEqual(a.fingerprint,b.fingerprint);
  assert.notEqual(a.objectPath,b.objectPath);
  assert.equal(h.objects.size,2);
});

test('an existing object with bytes that disagree with its hash path is rejected',async()=>{
  const value={d:'data:image/png;base64,QUJD'};
  const seed=harness();
  const fingerprint=await seed.api.fingerprintCover(value);
  const objectPath=seed.api.coverObjectPath(accountId,key,1,fingerprint);
  const h=harness({seed:[['covers/'+objectPath,new Blob(['tampered'],{type:'image/png'})]]});
  await assert.rejects(h.api.uploadImmutableCover(key,value,0,accountId,'token'),e=>e.code==='COVER_INTEGRITY');
  assert.equal(h.objects.size,1);
});

test('an upload failure without a verifiable pre-existing object does not publish a result',async()=>{
  const h=harness({failUpload:true});
  await assert.rejects(h.api.uploadImmutableCover(key,{d:'data:image/png;base64,QUJD'},0,accountId,'token'),/simulated upload network failure/);
  assert.equal(h.objects.size,0);
});

test('a newly uploaded object that fails read-back verification is rejected',async()=>{
  const h=harness({corruptAfterUpload:true});
  await assert.rejects(h.api.uploadImmutableCover(key,{d:'data:image/png;base64,QUJD'},0,accountId,'token'),e=>e.code==='COVER_INTEGRITY');
  assert.equal(h.objects.size,1);
});


test('immutable download verifies bytes against the pointer before unpacking',async()=>{
  const h=harness();
  const uploaded=await h.api.uploadImmutableCover(key,{d:'data:image/png;base64,QUJD'},0,accountId,'token');
  const downloaded=await h.api.downloadImmutableCover(uploaded,accountId,'token');
  assert.equal(downloaded.fingerprint,uploaded.fingerprint);
  assert.equal(downloaded.revision,uploaded.revision);
  assert.equal(downloaded.value.d,'data:image/png;base64,'+Buffer.from('data:image/png;base64,QUJD').toString('base64'));
});

test('immutable download rejects a pointer with a mismatched object path before fetching',async()=>{
  const h=harness();
  const state={key,revision:1,fingerprint:'sha256:'+'a'.repeat(64),objectPath:'mutable'};
  await assert.rejects(h.api.downloadImmutableCover(state,accountId,'token'),/pointer path does not match/);
  assert.equal(h.uploads.length,0);
});

test('immutable download rejects tampered remote bytes without returning an image',async()=>{
  const value={d:'data:image/png;base64,QUJD'};
  const seed=harness();
  const fingerprint=await seed.api.fingerprintCover(value);
  const objectPath=seed.api.coverObjectPath(accountId,key,1,fingerprint);
  const h=harness({seed:[['covers/'+objectPath,new Blob(['tampered'],{type:'image/png'})]]});
  await assert.rejects(h.api.downloadImmutableCover({key,revision:1,fingerprint,objectPath},accountId,'token'),e=>e.code==='COVER_INTEGRITY');
});
