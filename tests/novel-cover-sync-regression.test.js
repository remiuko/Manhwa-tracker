'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const source=fs.readFileSync(path.join(__dirname,'..','js/15-covers-find-dialog.js'),'utf8');
const helperStart=source.indexOf('  const normaliseNovelTitle=');
const helperEnd=source.indexOf('  const detail=async id =>',helperStart);
assert.ok(helperStart>=0&&helperEnd>helperStart,'novel title matching helpers exist');
const context={};
vm.runInNewContext(source.slice(helperStart,helperEnd)+';globalThis.api={normaliseNovelTitle,novelMatch};',context);
const {normaliseNovelTitle,novelMatch}=context.api;

test('novel title matching normalises punctuation, accents and provider aliases',()=>{
  assert.equal(normaliseNovelTitle('  L’Étranger: The Novel  '),'l etranger the');
  const candidate={id:'k123',title:{english:'The Beginning After the End',romaji:'Soshite Hajimari no Owari'},aliases:['The Beginning After The End'],coverImage:{large:'https://img.test/cover.jpg'}};
  const result=novelMatch('The Beginning After the End', [candidate]);
  assert.equal(result.candidate.id,'k123');
  assert.equal(result.score,1);
  assert.equal(result.ambiguous,false);
});

test('a close single spelling variation is accepted above the confidence threshold',()=>{
  const result=novelMatch('Reverend Insanit',[{id:'m7',title:{english:'Reverend Insanity',romaji:'Reverend Insanity'},coverImage:{large:'https://img.test/cover.jpg'}}]);
  assert.equal(result.candidate.id,'m7');
  assert.ok(result.score>=.88);
});

test('similarly ranked distinct titles are marked ambiguous rather than auto-linked',()=>{
  const results=[
    {id:'m1',title:{english:'Alpha Beta Gamma',romaji:'Alpha Beta Gamma'},coverImage:{large:'https://img.test/1.jpg'}},
    {id:'m2',title:{english:'Alpha Beta Gammx',romaji:'Alpha Beta Gammx'},coverImage:{large:'https://img.test/2.jpg'}},
    {id:'m3',title:{english:'Alpha Beta Gammy',romaji:'Alpha Beta Gammy'},coverImage:{large:'https://img.test/3.jpg'}}
  ];
  const result=novelMatch('Alpha Beta Gammz',results);
  assert.equal(result.candidate,null);
  assert.equal(result.ambiguous,true);
});

test('unrelated search results are never selected as a novel cover',()=>{
  const result=novelMatch('The Wandering Inn',[{id:'m8',title:{english:'The Beginning After the End',romaji:'The Beginning After the End'},coverImage:{large:'https://img.test/cover.jpg'}}]);
  assert.equal(result.candidate,null);
  assert.equal(result.ambiguous,false);
});

test('novel sync includes manually added titles and continues after per-title failures',()=>{
  const sync=source.slice(source.indexOf('Sync: refresh linked novels'),source.indexOf('wording follows the page'));
  assert.match(sync,/const items=window\.ShelfLibraryState\.items\.filter\(m=>TRK\.ok\(m\)\)/);
  assert.doesNotMatch(sync,/list\.filter\(m=>m\.mal&&TRK\.ok\(m\)\)/);
  assert.match(sync,/NOVEL\.search\(m\.title\)/);
  assert.match(sync,/try\{saved=await attachCover\(m,urls\)\}catch\(_\)\{failed\+\+\}/);
  assert.match(sync,/await sleep\(450\)/);
  assert.match(sync,/if\(changed\)save\(\)/);
});

test('cover retrieval tries direct provider images and two CORS image proxies',()=>{
  const start=source.indexOf('  const fetchCover=async urls =>');
  const end=source.indexOf('  const hasCover=m =>',start);
  const fetcher=source.slice(start,end);
  assert.match(fetcher,/images\.weserv\.nl/);
  assert.match(fetcher,/wsrv\.nl/);
  assert.match(fetcher,/b\.size<500/);
  assert.match(fetcher,/12000/);
});

test('cover proxy URLs preserve the HTTPS scheme required by image proxy hosts',async()=>{
  const start=source.indexOf('  const fetchCover=async urls =>');
  const end=source.indexOf('  const hasCover=m =>',start);
  const calls=[];
  const context={
    AbortController,Blob,Set,
    setTimeout:()=>1,clearTimeout:()=>{},
    fetch:async url=>{
      calls.push(url);
      if(calls.length===1)return {ok:false,status:403};
      return {ok:true,blob:async()=>new Blob(['x'.repeat(600)],{type:'image/jpeg'})};
    }
  };
  vm.runInNewContext(source.slice(start,end)+';globalThis.fetchCover=fetchCover;',context);
  await context.fetchCover(['https://media.kitsu.app/cover.jpg']);
  assert.match(calls[1],/url=https%3A%2F%2Fmedia\.kitsu\.app%2Fcover\.jpg/);
});

test('a stalled provider is aborted without blocking the responsive provider',async()=>{
  const start=source.indexOf('      const withDeadline=async task=>');
  const end=source.indexOf('      const out=[],byTitle=new Map()',start);
  assert.ok(start>=0&&end>start,'independent provider deadline implementation exists');
  const block=source.slice(start,end).replace('10000','20');
  const context={
    AbortController,Promise,setTimeout,clearTimeout,e:'responsive',
    kf:async(path,sig)=>({data:[{id:'123',attributes:{canonicalTitle:'Responsive Novel',titles:{en:'Responsive Novel'},posterImage:{large:'https://img.test/k.jpg'}},relationships:{}}]}),
    jf:()=>new Promise(()=>{}),
    shapeK:x=>({id:'k'+x.id,title:{english:x.attributes.titles.en,romaji:x.attributes.canonicalTitle},aliases:[x.attributes.titles.en],coverImage:{large:x.attributes.posterImage.large,medium:''}}),
    shape:x=>x
  };
  const run=vm.runInNewContext('(async()=>{'+block+';return {rs,ok}})()',context);
  const started=Date.now();
  const result=await run;
  assert.equal(result.rs[0].status,'fulfilled');
  assert.equal(result.rs[1].status,'rejected');
  assert.match(result.rs[1].reason.message,/timed out/);
  assert.ok(Date.now()-started<250,'responsive provider should not wait for the stalled provider retry cycle');
});

test('existing valid covers are not replaced by automatic discovery',()=>{
  const start=source.indexOf('  const attachCover=async');
  const end=source.indexOf('    const discover=async',start);
  assert.match(source.slice(start,end),/if\(hasCover\(m\)\)return false/);
});

test('novel provider requests retry one transient network failure with a bounded delay',async()=>{
  const start=source.indexOf('  const get=async (url,sig,accept) =>');
  const end=source.indexOf('  const jf=',start);
  const delays=[];
  let calls=0;
  const context={
    sleep:async ms=>delays.push(ms),AbortController,TypeError,
    setTimeout:()=>1,clearTimeout:()=>{},
    fetch:async()=>{calls++;if(calls===1)throw new TypeError('Failed to fetch');return {ok:true,json:async()=>({data:[]})}}
  };
  vm.runInNewContext(source.slice(start,end)+';globalThis.get=get;',context);
  const result=await context.get('https://provider.test/search');
  assert.deepEqual(JSON.parse(JSON.stringify(result)),{data:[]});
  assert.equal(calls,2);
  assert.deepEqual(delays,[500]);
});

test('novel provider requests respect Retry-After after a rate-limit response',async()=>{
  const start=source.indexOf('  const get=async (url,sig,accept) =>');
  const end=source.indexOf('  const jf=',start);
  const delays=[];
  let calls=0;
  const context={
    sleep:async ms=>delays.push(ms),AbortController,
    setTimeout:()=>1,clearTimeout:()=>{},
    fetch:async()=>{calls++;return calls===1
      ?{status:429,headers:{get:()=> '1'}}
      :{ok:true,json:async()=>({data:[]})}}
  };
  vm.runInNewContext(source.slice(start,end)+';globalThis.get=get;',context);
  await context.get('https://provider.test/search');
  assert.equal(calls,2);
  assert.deepEqual(delays,[1000]);
});

test('confident provider links survive an image download failure for the next sync attempt',()=>{
  const start=source.indexOf('    const discover=async m=>');
  const end=source.indexOf('return {saved,linked,error}',start)+'return {saved,linked,error}'.length;
  const discover=source.slice(start,end);
  assert.match(discover,/let saved=false,error=null/);
  assert.match(discover,/catch\(e\)\{error=e\}/);
  assert.match(discover,/return \{saved,linked,error\}/);
});
