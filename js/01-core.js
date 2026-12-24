/* Manhwa shelf - Seed data, helpers, fuzzy search, sorting, drag-to-reorder, sparklines */

(() => {
/* Local-first storage and offline app bootstrap. Loaded before feature modules. */
const idb=new Promise((ok,no) => {
  const r=indexedDB.open('manhwa-shelf',1);
  r.onupgradeneeded=() => r.result.createObjectStore('d');
  r.onsuccess=() => ok(r.result);
  r.onerror=() => no(r.error)
});

const run=async (mode,f) => {
  const db=await idb;
  return new Promise((ok,no) => {
    const t=db.transaction('d',mode),q=f(t.objectStore('d'));
    t.oncomplete=() => ok(q.result);
    const fail=() => no(t.error||q?.error||new DOMException('IndexedDB transaction failed','UnknownError'));
    t.onerror=t.onabort=fail;
    if(q) q.onerror=fail
  })
};

const doc=p => ({ set: v => run('readwrite',o => o.put(v,p)),delete: () => run('readwrite',o => o.delete(p)),onSnapshot: (cb,err) => run('readonly',o => o.get(p)).then(v => cb({ exists: !!v,data: () => v,metadata: { fromCache: false } }),err) });

const collection=p => ({
doc: k => doc(p+'/'+k),onSnapshot: async (cb,err) => {
    try {
      const db=await idb;
      const docs=await new Promise((ok,no) => {
        const t=db.transaction('d','readonly'),o=t.objectStore('d'),r=IDBKeyRange.bound(p+'/',p+'/\uffff');
        const keys=o.getAllKeys(r),vals=o.getAll(r);
        const fail=() => no(t.error||keys.error||vals.error||new DOMException('IndexedDB collection read failed','UnknownError'));
        t.oncomplete=() => ok(keys.result.map((k,n) => ({id:k.slice(p.length+1),data:() => vals.result[n]})));
        t.onerror=t.onabort=fail;
        keys.onerror=vals.onerror=fail
      });
      cb({docs})
    } catch(e) {
      err(e)
    }
  }
});

const STORAGE_LIBRARY_KEY='data/users/me/shelf';
const STORAGE_COVER_PREFIX=STORAGE_LIBRARY_KEY+'/covers/';
const shelfLibrary=Object.freeze({
  read:async()=>{
    const stored=await run('readonly',o=>o.get(STORAGE_LIBRARY_KEY));
    if(stored===undefined)return null;
    if(!stored||!Array.isArray(stored.items))throw new Error('The local library record is invalid.');
    return stored.items;
  },
  write:items=>{
    if(!Array.isArray(items))return Promise.reject(new Error('The local library must be an array.'));
    return run('readwrite',o=>o.put({items},STORAGE_LIBRARY_KEY));
  }
});
const shelfCovers=Object.freeze({
  listKeys:()=>run('readonly',o=>o.getAllKeys(IDBKeyRange.bound(STORAGE_COVER_PREFIX,STORAGE_COVER_PREFIX+'\uffff'))),
  read:key=>run('readonly',o=>o.get(STORAGE_COVER_PREFIX+key)),
  writeMissing:entries=>{
    if(!Array.isArray(entries)
      ||entries.some(x=>!Array.isArray(x)||x.length!==2||typeof x[0]!=='string'||!x[0]||typeof x[1]!=='string')
      ||new Set(entries.map(x=>x[0])).size!==entries.length)
      return Promise.reject(new Error('The local cover batch is invalid.'));
    if(!entries.length)return Promise.resolve();
    return run('readwrite',o=>{
      let first=null;
      entries.forEach(([key,value])=>{
        const check=o.get(STORAGE_COVER_PREFIX+key);
        if(!first)first=check;
        check.onsuccess=()=>{if(check.result===undefined)o.put(value,STORAGE_COVER_PREFIX+key)};
      });
      return first;
    })
  }
});
window.ShelfStorage=Object.freeze({
  db:Object.freeze({doc,collection}),
  user:Object.freeze({id:async () => 'me'}),
  library:shelfLibrary,
  covers:shelfCovers,
  downloads:Object.freeze({
    save:async ({filename,data}) => {
      const a=document.createElement('a');
      const url=URL.createObjectURL(data instanceof Blob?data:new Blob([data]));
      a.href=url;
      a.download=filename;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url),60000)
    }
  })
});

Promise.resolve(navigator.storage?.persist?.()).catch(() => {});
if('serviceWorker' in navigator) addEventListener('load',() => {
  const had=!!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').catch(() => { });
  navigator.serviceWorker.addEventListener('controllerchange',() => {
    if(!had||document.getElementById('upd_bar')) return;
    const b=document.createElement('div');
    b.id='upd_bar';
    b.setAttribute('role','status');
    b.style.cssText='position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom,0px));z-index:99999;display:flex;align-items:center;gap:10px;justify-content:space-between;padding:10px 12px;background:#181c22;color:#eef0f2;border:1px solid #303743;border-radius:12px;box-shadow:0 8px 24px #0008;font-size:14px';
    b.innerHTML='<span>Shelf was updated.</span><span><button type="button" class="main" id="upd_go">Reload</button> <button type="button" id="upd_x" aria-label="Dismiss">Later</button></span>';
    document.body.appendChild(b);
    b.querySelector('#upd_go').onclick=() => location.reload();
    b.querySelector('#upd_x').onclick=() => b.remove()
  })
});

})();

const SEED=[],KEY='manhwaShelf.v1',FIELDS=['zoom','fit','pos','gallery','added','updated','readAt','cover','title','genre','status','rel','read','total','latest','al','characters','art','story','world','notes','reviews','reviewDraft','doneAt','desc','unfollow','bm','kind','mal','link'],
  ST=['Reading','Backlog','Completed','Dropped'],CATS=['characters','art','story','world'],RELS=['Ongoing','Hiatus','Completed','Cancelled'],RC={ Ongoing: '#22C55E',Hiatus: '#64748B',Completed: '#94A3B8',Cancelled: '#EF4444' },TABS=['Reading','Backlog','Completed','Dropped'],L=s => s,GS=m => String(m.genre||'').split(',').map(t => t.trim()).filter(Boolean),$=s => document.querySelector(s);

let covers={},covRef=null,pic=null;
const libraryState={items:Object.freeze(SEED.slice())};
const commitLibraryItems=items => (libraryState.items=Object.freeze(items));
window.ShelfLibraryState=Object.freeze({
  get items(){return libraryState.items},
  replace(items){
    if(!Array.isArray(items)) throw new TypeError('The library must be an array.');
    return commitLibraryItems(items.slice())
  },
  insert(item,index=libraryState.items.length){
    if(!item||typeof item!=='object'||Array.isArray(item)) throw new TypeError('A library title must be an object.');
    if(!Number.isInteger(index)||index<0||index>libraryState.items.length) throw new RangeError('The library insertion index is invalid.');
    const next=libraryState.items.slice();
    next.splice(index,0,item);
    commitLibraryItems(next);
    return index
  },
  update(index,item){
    if(!Number.isInteger(index)||index<0||index>=libraryState.items.length) throw new RangeError('The library update index is invalid.');
    if(!item||typeof item!=='object'||Array.isArray(item)) throw new TypeError('A library title must be an object.');
    const next=libraryState.items.slice();
    next[index]=item;
    commitLibraryItems(next);
    return item
  },
  removeAt(index){
    if(!Number.isInteger(index)||index<0||index>=libraryState.items.length) throw new RangeError('The library removal index is invalid.');
    const next=libraryState.items.slice(),removed=next.splice(index,1)[0];
    commitLibraryItems(next);
    return removed
  },
  removeMany(indices){
    if(!Array.isArray(indices)||indices.some(i=>!Number.isInteger(i))) throw new TypeError('Library removal indexes must be integers.');
    const valid=[...new Set(indices)].filter(i=>i>=0&&i<libraryState.items.length).sort((a,b)=>b-a);
    const next=libraryState.items.slice();
    const removed=valid.map(index=>({index,item:next.splice(index,1)[0]}));
    commitLibraryItems(next);
    return removed.reverse()
  }
});
/* Read-only compatibility bridge for legacy readers. All collection writes
   must go through the validated library-state owner. */
Object.defineProperty(window,'list',{
  configurable:false,
  enumerable:false,
  get:()=>window.ShelfLibraryState.items,
  set:()=>{throw new TypeError('Replace the library through ShelfLibraryState.')}
});

const esc=v => String(v??'').replace(/[&<>"']/g,c => '&#'+c.charCodeAt(0)+';');

/**
 * Smoothly scrolls an element to just under the sticky top bar.
 * Waits two frames so a section that was only just drawn has its final position.
 *
 * Args:
 *   sel (string|Element): Selector or element to scroll to.
 *   gap (number): Extra space left above it, in pixels.
 */
function goTo(sel,gap=12) {
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const e=typeof sel==='string'? document.querySelector(sel):sel;
    if(!e||e.hidden||!e.getClientRects().length) return;
    const nav=document.getElementById('nav'),top=nav? nav.getBoundingClientRect().height:0;
    scrollTo({ top: Math.max(0,e.getBoundingClientRect().top+scrollY-top-gap),behavior: 'smooth' })
  }))
}

/* ---- fuzzy search (Fuse.js; falls back to plain substring match if its script hasn't loaded) ---- */

let fzNames=null,fz=null;

function fuzzy(q,getNames) {
  q=String(q||'').trim();
  if(!q) return null;
  const ql=q.toLowerCase(),names=getNames(),out=new Map();

  names.forEach((n,i) => {
    if(String(n).toLowerCase().includes(ql)) out.set(i,-1)
  });

  if(window.Fuse&&ql.length>=3) {
    if(!fz||names!==fzNames) {
      fz=new Fuse(names.map((t,i) => ({ t: String(t),i })),{ keys: ['t'],threshold: .35,ignoreLocation: true,minMatchCharLength: 2,includeScore: true });
      fzNames=names
    }

    for(const r of fz.search(q)) if(!out.has(r.item.i)) out.set(r.item.i,r.score)
  }

  return out
}
/* ---- drag to reorder (Sortable.js). Order only changes under the "My order" sort. ---- */

let lsort=null,dragAt=0;

const sortOn=() => so==='manual'&&!selOn;

function setupSort() {
  const el=$('#list');
  if(!el) return;

  // The drag library only runs while "My order" is the sort. In every other mode it is
  // removed, so tapping titles (including in Select mode) never reaches code from another site.
  if(!(sortOn()&&window.Sortable)) {
    if(lsort) {
      try { lsort.destroy() } catch(e) { }
      lsort=null
    }
    return
  }

  if(lsort) return;

  if(!el.dataset.dg) {
    el.dataset.dg=1;
    el.addEventListener('click',e => {
      if(Date.now()-dragAt<400) {
        e.preventDefault();
        e.stopImmediatePropagation()
      }
    },true)
  }

  try {
    lsort=Sortable.create(el,{
      draggable: 'article',animation: 160,delay: 220,delayOnTouchOnly: true,touchStartThreshold: 6,forceFallback: true,fallbackOnBody: true,fallbackTolerance: 4,
      onEnd(e) {
        dragAt=Date.now();
        if(e.oldIndex!==e.newIndex) reorderTo([...el.querySelectorAll(':scope>article')].map(a => +a.dataset.open))
      }
    })
  } catch(e) {
    lsort=null
  }
}

function reorderTo(order) {
  if(!ready) {
    draw();
    return
  }

  const slots=[...order].sort((a,b) => a-b),old=list.slice(),next=old.slice(),to=new Map();

  order.forEach((idx,k) => {
    next[slots[k]]=old[idx];
    to.set(idx,slots[k])
  });
  window.ShelfLibraryState.replace(next);

  sel=new Set([...sel].map(i => to.has(i)? to.get(i):i));
  save()
}
/* ---- hand-written SVG sparklines ---- */

const spark=(v,o={}) => {
  v=v.filter(Number.isFinite);
  if(v.length<2) return '';
  const mn=Math.min(...v),mx=Math.max(...v);
  if(mx===mn) return '';

  const W=o.w||120,H=o.h||24,p=3,X=i => p+i*(W-2*p)/(v.length-1),Y=a => H-p-(a-mn)/(mx-mn)*(H-2*p),pts=v.map((a,i) => [X(i),Y(a)]),
    d=pts.map((q,i) => (i? 'L':'M')+q[0].toFixed(1)+' '+q[1].toFixed(1)).join(''),e=pts[pts.length-1];

  return `<svg class="spk" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(o.label||'Trend')}" style="--c:${o.c||'var(--t3)'}"><path class="a" d="${d}L${e[0].toFixed(1)} ${H}L${pts[0][0].toFixed(1)} ${H}Z"/><path class="l" d="${d}"/><circle cx="${e[0].toFixed(1)}" cy="${e[1].toFixed(1)}" r="2.2"/></svg>`
};
/* monthly buckets over the last `span` months: 'count' per month, 'cum' running total, 'avg' mean of months that have data */

const MS=(rows,mode,span=12) => {
  const k=t => {
    const d=new Date(t);
    return d.getFullYear()*12+d.getMonth()
  },now=k(Date.now()),b=[];
  for(let i=0;i<span;i++)b.push({ n: 0,s: 0 });
  let base=0;

  rows.forEach(r => {
    if(!(r.t>0)) return;
    const o=now-k(r.t);
    if(o<0) return;
    if(o>=span) {
      base++;
      return
    }
    const x=b[span-1-o];
    x.n++;
    x.s+=r.v||0
  });

  if(mode==='avg') return b.filter(x => x.n).map(x => x.s/x.n);

  if(mode==='cum') {
    let c=base;
    return b.map(x => c+=x.n)
  }

  return b.map(x => x.n)
};

const barT=v => {
  v=+v;
  return v>0? `transform:scaleX(${Math.min(10,v)/10});background:${v<6? '#EF4444':v<7.5? '#F59E0B':'#22C55E'}`:'transform:scaleX(0)'
};
/* ---- AI overview ----
   AI_URL is your proxy. On Netlify it is the function in netlify/functions/overview.mjs.
   If the app is hosted elsewhere (e.g. GitHub Pages), use the full Netlify address,
   e.g. 'https://YOUR-SITE.netlify.app/.netlify/functions/overview'. */

const AI_URL='/.netlify/functions/overview',AI_KEY=KEY+'.ai',AI_FIELDS=['trajectory_archetype','score_summary','headline','journey_analysis','looking_ahead'];

let aiS={ t: '',busy: false,err: '' };

const aiLoad=() => {
  try {
    return JSON.parse(localStorage.getItem(AI_KEY)||'{}')||{}
  } catch(e) {
    return {}
  }
};

const aiSave=o => {
  try {
    localStorage.setItem(AI_KEY,JSON.stringify(o))
  } catch(e) { }
};

const aiHash=s => {
  let h=5381;
  for(let i=0;i<s.length;i++)h=(h*33^s.charCodeAt(i))>>>0;
  return h.toString(36)
};

function aiPayload(m) {

  const P=m.reviews.filter(x => avg(x)!==null).sort((a,b) => a.t-b.t||(+a.ch||0)-(+b.ch||0));

  if(!P.length) return null;

  const B=baseline(m),r1=v => Math.round(v*10)/10,sc=v => v===''||v==null? null:+v;

  return {    
title: m.title,genres: GS(m),user_genre_avg: B? r1(B.v):null,user_genre_avg_basis: B? B.label:null,
    logs: P.map((x,i) => {

      const o={        
context: x.context||(x.ch!==''&&x.ch!=null? 'Ch. '+x.ch:''),status: i===P.length-1? m.status:x.mode,overall_score: r1(avg(x)),
        sub_scores: { chars: sc(x.characters),art: sc(x.art),story: sc(x.story),world: sc(x.world) },positive_tags: x.good,negative_tags: x.bad      
};

      if(x.ch!==''&&x.ch!=null) o.chapter=+x.ch;

      if(x.text&&x.text.trim()) o.note=x.text.trim().slice(0,600);

      return o
    })  
}
}

let aiOpen=false,rvOpen=false,cmpOpen=false,rvDesc=true;
try {
  rvDesc=localStorage.getItem(KEY+'.rvOrder')!=='asc'
} catch(e) { }

addEventListener('hashchange',() => {
  aiOpen=rvOpen=cmpOpen=false
});

const scol=v => v>=7.495? '#22C55E':v>=5.995? '#F59E0B':'#EF4444';

const sxChev='<svg class="chv" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';

const sx=o => `<section class="sx${o.open? '':' min'}"><div class="sx-h"><button class="sx-t" data-ai="${o.act}" aria-expanded="${!!o.open}"><span class="dot" style="--c:${o.dot}"></span><b>${o.title}</b>${o.count!=null? `<span class="ct">${o.count}</span>`:''}<span class="pv">${o.open&&!o.pvAlways? '':esc(o.pv||'')}</span>${sxChev}</button>${o.side||''}</div>${o.body&&(o.open||o.always)? `<div class="sx-b">${o.body}</div>`:''}</section>`;

const aiHas=m => {
  const c=aiLoad()[m.title];
  return !!(c&&c.data)
};

function aiBlock(m) {

  const p=aiPayload(m);
  if(!p) return '';

  const key=m.title,sig=aiHash(JSON.stringify(p)),c=aiLoad()[key],has=!!(c&&c.data),fresh=has&&c.sig===sig,busy=aiS.busy&&aiS.t===key,d=has? c.data:null;

  const err=aiS.t===key&&aiS.err? `<p class="ai-e">${esc(aiS.err)}</p>`:'';

  const btn=`<button class="sx-a" data-ai="go" ${busy? 'disabled':''}>${busy? 'Reading your logs…':has? (fresh? 'Regenerate':'Update overview'):'Generate'}</button>`;

  if(!has) return `<section class="sx"><div class="sx-h"><div class="sx-t static"><span class="dot" style="--c:#a78bda"></span><b>AI overview</b><span class="pv">Not generated yet</span></div>${btn}</div>${err? `<div class="sx-b">${err}</div>`:''}</section>`;

  const body=`<div class="ak"><span class="cp">${esc(d.trajectory_archetype)}</span><span class="sm">${esc(d.score_summary)}</span></div><p class="wr-h">${esc(d.headline)}</p><p class="wr-s">${esc(d.journey_analysis)}</p><p class="wr-s">${esc(d.looking_ahead)}</p>${fresh? '':'<p class="ai-n">Your reviews have changed since this was written.</p>'}${err}<div class="sx-f">${btn}</div>`;

  return sx({ title: 'AI overview',dot: '#a78bda',pv: d.trajectory_archetype+' · '+d.score_summary,open: aiOpen,act: 'toggle',body })
}

document.addEventListener('click',async e => {

  const b=e.target.closest('[data-ai]');
  if(!b) return;
  const act=b.dataset.ai;

  if(act==='toggle') {
    aiOpen=!aiOpen;
    page();
    return
  }

  if(act==='rtoggle') {
    rvOpen=!rvOpen;
    page();
    return
  }

  if(act==='order') {
    rvDesc=!rvDesc;
    try {
      localStorage.setItem(KEY+'.rvOrder',rvDesc? 'desc':'asc')
    } catch(x) { }
    page();
    return
  }

  if(act==='compose') {
    if(cmpOpen||(draft&&draft.id)) {
      cmpOpen=false;
      if(draft&&draft.id) draft={ ...blank(cur()),i: cur() }
    } else cmpOpen=true;
    page();
    return
  }

  if(act!=='go'||aiS.busy) return;

  const m=list[cur()];
  if(!m) return;
  const p=aiPayload(m);
  if(!p) return;

  const key=m.title,sig=aiHash(JSON.stringify(p));
  aiS={ t: key,busy: true,err: '' };
  page();

  try {

    const r=await fetch(AI_URL,{ method: 'POST',headers: { 'Content-Type': 'application/json' },body: JSON.stringify(p) });

    if(!r.ok) {
      let t='';
      try {
        t=(await r.json()).error||''
      } catch(_) { }
      throw new Error(t||'server replied '+r.status)
    }

    const d=await r.json();

    if(!AI_FIELDS.every(k => typeof d[k]==='string'&&d[k].trim())) throw new Error('the reply was missing fields');

    const all=aiLoad();
    all[key]={ sig,t: Date.now(),data: Object.fromEntries(AI_FIELDS.map(k => [k,d[k].trim()])) };
    aiSave(all);
    aiS={ t: key,busy: false,err: '' };

  } catch(x) {
    aiS={ t: key,busy: false,err: 'Couldn’t get an AI overview ('+((x&&x.message)||'network error')+').' }
  }

  page()
});


