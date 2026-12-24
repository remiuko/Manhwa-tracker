/* Manhwa shelf - Cover images (proxy fallbacks), Kitsu/MAL search, Find dialog for novels */
/**
 * Webnovel pages use MyAnimeList (through the Jikan API) for search and sync
 * instead of AniList. Titles keep their MyAnimeList id in the `mal` field.
 */
(() => {
  const J='https://api.jikan.moe/v4',ST={ Publishing: 'RELEASING',Finished: 'FINISHED','On Hiatus': 'HIATUS',Discontinued: 'CANCELLED' },REL={ RELEASING: 'Ongoing',FINISHED: 'Completed',HIATUS: 'Hiatus',CANCELLED: 'Cancelled' };
  const sleep=ms => new Promise(r => setTimeout(r,ms));
  const K='https://kitsu.io/api/edge',KS={ current: 'RELEASING',finished: 'FINISHED' };
  const get=async (url,sig,accept) => {
    let last;
    for(let attempt=0;attempt<2;attempt++){
      const c=new AbortController(),t=setTimeout(()=>c.abort(),9000);
      if(sig)sig.addEventListener('abort',()=>c.abort(),{once:true});
      try{
        if(sig&&sig.aborted)throw new DOMException('Request cancelled','AbortError');
        const r=await fetch(url,{signal:c.signal,headers:{Accept:accept||'application/json'}});
        if(r.status===429){
          const retry=Number(r.headers&&r.headers.get&&r.headers.get('Retry-After'))*1000;
          const error=new Error('provider rate limit (429)');error.retryable=true;error.retryAfter=Number.isFinite(retry)&&retry>0?Math.min(retry,2500):800;throw error
        }
        if(!r.ok){
          const error=new Error('server replied '+r.status);error.retryable=r.status>=500;throw error
        }
        return await r.json()
      }catch(e){
        if(e&&e.name==='AbortError'&&!(sig&&sig.aborted)){last=new Error('no reply after 9 seconds');last.retryable=true}
        else last=e;
        if(attempt===0&&!(sig&&sig.aborted)&&(last.retryable||last instanceof TypeError)){
          await sleep(last.retryAfter||500);
          continue
        }
        throw last
      }finally{clearTimeout(t)}
    }
    throw last||new Error('provider request failed')
  };
  const jf=(path,sig) => get(J+path,sig);
  const kf=(path,sig) => get(K+path,sig,'application/vnd.api+json');
  const nid=id => /^[km]/.test(String(id))? String(id):'m'+id;
  const shape=x => ({
    id: 'm'+x.mal_id,status: ST[x.status]||'',chapters: x.chapters||0,
    genres: [...(x.genres||[]),...(x.themes||[])].map(g => g.name).slice(0,8),
    title: { english: x.title_english||x.title,romaji: x.title },
    aliases: [x.title_english,x.title,x.title_japanese].filter(Boolean),
    coverImage: { medium: x.images&&x.images.jpg&&(x.images.jpg.image_url||''),large: x.images&&x.images.jpg&&(x.images.jpg.large_image_url||x.images.jpg.image_url||'') },
    desc: x.synopsis||''
  });
  const shapeK=(x,inc) => {
    const a=x.attributes||{},cat=new Map((inc||[]).filter(i => i.type==='categories').map(i => [i.id,(i.attributes||{}).title])),
      ids=((x.relationships&&x.relationships.categories&&x.relationships.categories.data)||[]).map(r => cat.get(r.id)).filter(Boolean),pi=a.posterImage||{};
    return { id: 'k'+x.id,status: KS[a.status]||'',chapters: a.chapterCount||0,genres: ids.slice(0,8),
      title: { english: (a.titles&&a.titles.en)||a.canonicalTitle,romaji: a.canonicalTitle },
      aliases: [...Object.values(a.titles||{}),a.canonicalTitle].filter(Boolean),
      coverImage: { medium: pi.small||pi.medium||'',large: pi.large||pi.original||pi.medium||'' },desc: a.synopsis||'' }
  };
  /* Conservative title matching for manually added novels. */
  const normaliseNovelTitle=value=>String(value||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'')
    .toLowerCase().replace(/&/g,' and ').trim().replace(/\b(web\s*novel|light\s*novel|novel)\b$/,' ')
    .replace(/[^a-z0-9]+/g,' ').trim().replace(/\s+/g,' ');
  const editSimilarity=(a,b)=>{
    if(!a||!b)return 0;
    if(a===b)return 1;
    let prev=Array.from({length:b.length+1},(_,i)=>i);
    for(let i=1;i<=a.length;i++){
      const row=[i];
      for(let j=1;j<=b.length;j++)row[j]=Math.min(row[j-1]+1,prev[j]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));
      prev=row;
    }
    return 1-prev[b.length]/Math.max(a.length,b.length)
  };
  const novelMatch=(title,results)=>{
    const query=normaliseNovelTitle(title);
    if(!query||!Array.isArray(results)||!results.length)return {candidate:null,score:0,ambiguous:false};
    const grouped=new Map();
    for(const candidate of results){
      const aliases=[candidate.title&&candidate.title.english,candidate.title&&candidate.title.romaji,...(candidate.aliases||[])].filter(Boolean);
      let best=0,bestAlias='';
      for(const alias of aliases){
        const norm=normaliseNovelTitle(alias);
        if(!norm)continue;
        const edit=editSimilarity(query,norm),qa=new Set(query.split(' ')),na=new Set(norm.split(' '));
        const overlap=[...qa].filter(x=>na.has(x)).length/Math.max(1,new Set([...qa,...na]).size);
        const score=norm===query?1:edit*.92+overlap*.08;
        if(score>best){best=score;bestAlias=norm}
      }
      if(!bestAlias)continue;
      const prior=grouped.get(bestAlias);
      if(!prior||(!prior.coverImage?.large&&!prior.coverImage?.medium&&(candidate.coverImage?.large||candidate.coverImage?.medium)))
        grouped.set(bestAlias,{...candidate,_score:best});
    }
    const ranked=[...grouped.values()].sort((a,b)=>b._score-a._score);
    const top=ranked[0],second=ranked[1],gap=top?top._score-(second?second._score:0):0;
    const ambiguous=!!(top&&top._score>=.88&&second&&second._score>=.82&&gap<.08);
    return {candidate:top&&top._score>=.88&&!ambiguous?top:null,score:top?top._score:0,ambiguous,runnerUp:second?second._score:0};
  };
  const detail=async id => {
    id=nid(id);
    if(id[0]==='k') { const a=((await kf('/manga/'+id.slice(1))).data||{}).attributes||{},pi=a.posterImage||{}; return { status: KS[a.status]||'',chapters: a.chapterCount||0,covers: [pi.large,pi.original,pi.medium,pi.small].filter(Boolean) } }
    const d=(await jf('/manga/'+id.slice(1))).data||{},ij=(d.images&&d.images.jpg)||{}; return { status: ST[d.status]||'',chapters: d.chapters||0,covers: [ij.large_image_url,ij.image_url].filter(Boolean) }
  };
  /* Cover images: try the site directly, then through an image proxy that allows browser requests (MyAnimeList's image host does not) */
  const fetchCover=async urls => {
    const us=[...new Set((urls||[]).filter(u=>typeof u==='string'&&/^https?:\/\//i.test(u)))];
    const proxies=us.flatMap(u=>{
      const source=u;
      return [
        'https://images.weserv.nl/?url='+encodeURIComponent(source)+'&w=700&output=jpg',
        'https://wsrv.nl/?url='+encodeURIComponent(source)+'&w=700&output=jpg'
      ]
    });
    let last;
    for(const u of [...us,...proxies]) {
      const c=new AbortController(),t=setTimeout(()=>c.abort(),12000);
      try {
        const r=await fetch(u,{signal:c.signal});
        if(!r.ok)throw new Error('image server replied '+r.status);
        const b=await r.blob();
        if(!/^image\//i.test(b.type)||b.size<500)throw new Error('response was not a usable image');
        return b
      } catch(e) { last=e } finally { clearTimeout(t) }
    }
    throw last||new Error('provider did not supply a cover image')
  };
  const hasCover=m => { try { return !!window.ShelfCovers.source(m) } catch(_) { return !!m.cover } };
  window.NOVEL={
    async search(q,sig) {
      const e=encodeURIComponent(q);
      /* Give each provider its own deadline. A slow API must not hold back
         usable results from the other provider; abort the timed-out request. */
      const withDeadline=async task=>{
        const controller=new AbortController();let timer;
        try{
          return await Promise.race([
            task(controller.signal),
            new Promise((_,reject)=>{
              timer=setTimeout(()=>{
                controller.abort();
                reject(new Error('provider timed out after 10 seconds'))
              },10000)
            })
          ])
        }finally{clearTimeout(timer)}
      };
      const kp=withDeadline(sig=>kf('/manga?filter[text]='+e+'&filter[subtype]=novel&include=categories&page[limit]=10',sig)
        .then(r=>(r.data||[]).map(x=>shapeK(x,r.included))));
      const jp=withDeadline(sig=>jf('/manga?q='+e+'&type=novel&limit=10',sig).then(r=>(r.data||[]).map(shape)));
      const rs=await Promise.allSettled([kp,jp]),ok=rs.filter(r=>r.status==='fulfilled');
      if(!ok.length)throw new Error('Kitsu and MyAnimeList could not be reached: '+((rs[0].reason&&rs[0].reason.message)||'network error'));
      const out=[],byTitle=new Map(),warnings=rs.filter(r=>r.status==='rejected').map(r=>r.reason&&r.reason.message||'provider unavailable');
      ok.forEach(r=>r.value.forEach(x=>{
        const aliases=[x.title.english,x.title.romaji,...(x.aliases||[])].filter(Boolean);
        const key=normaliseNovelTitle(aliases[0]||aliases[1]||'');
        if(!key){out.push(x);return}
        const prior=byTitle.get(key);
        if(!prior){byTitle.set(key,x);out.push(x)}
        else {
          prior.aliases=[...new Set([...(prior.aliases||[]),...aliases])];
          if(!prior.coverImage.large&&x.coverImage.large)prior.coverImage.large=x.coverImage.large;
          if(!prior.coverImage.medium&&x.coverImage.medium)prior.coverImage.medium=x.coverImage.medium;
          if(!prior.desc&&x.desc)prior.desc=x.desc;
        }
      }));
      const result=out.slice(0,16);
      result.warnings=warnings;
      return result
    }
  };
  const $2=s => document.querySelector(s),nov=() => !!(window.TRK&&TRK.nov());

  /* ---- Find dialog: reuse the AniList pop-up, but search novels ---- */
  const dlg=$2('#al_dlg'),res=$2('#al_res');
  let nv=false,found=[];
  const reset=() => { nv=false; const h=dlg.querySelector('h3'); if(h) h.textContent='Find on AniList'; const q=$2('#al_q'); if(q) q.placeholder='Search a manga or manhwa title' };
  if(dlg) {
    dlg.addEventListener('close',reset);
    document.addEventListener('click',e => {
      if(!e.target.closest||!e.target.closest('#al_b')||!nov()) return;
      e.stopImmediatePropagation(); e.preventDefault();
      nv=true; found=[];
      dlg.querySelector('h3').textContent='Find a webnovel';
      $2('#al_q').placeholder='Search a webnovel or light novel';
      res.innerHTML='<p>Pick a result to add it with its cover, genres and chapter count. Results come from Kitsu and MyAnimeList.</p>';
      window.ShelfDialogs.showModal(dlg);
      if(!matchMedia('(pointer:coarse)').matches) $2('#al_q').focus()
    },true);
    dlg.addEventListener('submit',async e => {
      if(!nv) return;
      e.stopImmediatePropagation(); e.preventDefault();
      const q=$2('#al_q').value.trim(); if(!q) return;
      res.innerHTML='<p>Searching…</p>';
      try { found=await NOVEL.search(q) } catch(x) {
        res.innerHTML='<p>Couldn’t reach Kitsu or MyAnimeList ('+esc((x&&x.message)||'request blocked')+'). You can still add it yourself: close this and tap + to enter the title, a link and your chapter.</p>'; return
      }
      res.innerHTML=found.length? found.map((x,i) => { const t=x.title.english||x.title.romaji,have=window.ShelfLibraryState.items.some(m => m.mal&&nid(m.mal)===x.id);
        return `<button class="alr" data-i="${i}">${x.coverImage.medium? `<img src="${esc(x.coverImage.medium)}" alt="" loading="lazy">`:'<i></i>'}<span><b>${esc(t)}</b><small>${esc([REL[x.status]||'',x.chapters? x.chapters+' ch':'',x.genres.slice(0,3).join(', ')].filter(Boolean).join(' · '))}</small>${have? '<br><em>Already in your library</em>':''}</span></button>` }).join(''):'<p>No matches. Try another spelling.</p>'
    },true);
    dlg.addEventListener('click',async e => {
      const b=nv&&e.target.closest&&e.target.closest('#al_res [data-i]'); if(!b) return;
      e.stopImmediatePropagation();
      if(!ready) return;
      const x=found[+b.dataset.i]; if(!x) return;
      const t=x.title.english||x.title.romaji;
      if(window.ShelfLibraryState.items.some(m => m.mal&&nid(m.mal)===x.id)) { $2('#note').textContent=t+' is already in your library.'; dlg.close(); return }
      b.disabled=true;
      const now=Date.now(),fin=x.status==='FINISHED'&&x.chapters>0;
      const m=window.ShelfDomain.cleanTitle({ title: t,mal: x.id,genre: x.genres.join(', '),status: 'Backlog',rel: REL[x.status]||'',latest: x.chapters||'',total: fin? x.chapters:'',read: 0,desc: x.desc,added: now,updated: now,kind: TRK.cur()||TRK.def() });
      let cv=false;
      try {
        const d=await shrink(await fetchCover([x.coverImage.large,x.coverImage.medium])),k='c'+now.toString(36)+Math.random().toString(36).slice(2,6);
        if(await window.ShelfCovers.put(k,d)) { m.cover=k; cv=true }
      } catch(_) { }
      window.ShelfLibraryState.insert(m); save();
      $2('#note').textContent='Added '+t+(cv? '.':' without a cover (it couldn’t be downloaded).');
      dlg.close()
    },true)
  }

  /* ---- Sync: refresh linked novels and discover covers for manually added titles ---- */
  let busy=false;
  document.addEventListener('click',async e=>{
    if(!e.target.closest||!e.target.closest('#sync_b')||!nov())return;
    e.stopImmediatePropagation();e.preventDefault();
    if(busy||window.ShelfSyncState.get('al')||!ready)return;
    const items=window.ShelfLibraryState.items.filter(m=>TRK.ok(m)),note=$2('#note');
    if(!items.length){note.textContent='There are no novels in this library to check.';return}
    busy=true;window.ShelfSyncState.set('al',1);window.ShelfSyncState.set('ae',false);syncUI();
    let changed=0,done=0,added=0,missing=0,ambiguous=0,unmatched=0,failed=0;
    const attachCover=async(m,urls)=>{
      if(hasCover(m))return false;
      if(!urls||!urls.length){missing++;return false}
      note.textContent='Downloading cover… '+done+' of '+items.length;
      const data=await shrink(await fetchCover(urls)),key='c'+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
      if(!await window.ShelfCovers.put(key,data))throw new Error('image could not be saved to this device');
      m.cover=key;return true
    };
    const discover=async m=>{
      const results=await NOVEL.search(m.title);
      if(results.warnings&&results.warnings.length)failed++;
      const found=novelMatch(m.title,results);
      if(found.ambiguous){ambiguous++;return {saved:false,linked:false}}
      if(!found.candidate){unmatched++;return {saved:false,linked:false}}
      const candidate=found.candidate,linked=!m.mal&&!!candidate.id;
      if(linked)m.mal=candidate.id;
      let saved=false,error=null;
      try{saved=await attachCover(m,[candidate.coverImage.large,candidate.coverImage.medium].filter(Boolean))}catch(e){error=e}
      return {saved,linked,error}
    };
    try{
      for(const m of items){
        done++;
        note.textContent='Checking novel '+done+' of '+items.length+'…';
        let itemChanged=false,urls=[];
        try{
          if(m.mal){
            try{
              const d=await detail(m.mal),rel=REL[d.status]||m.rel,n=d.chapters||0;
              if(rel&&rel!==m.rel){m.rel=rel;itemChanged=true}
              if(n>(+m.latest||0)){m.latest=n;itemChanged=true}
              urls=d.covers||[];
            }catch(_){failed++}
          }
          if(!hasCover(m)){
            let saved=false;
            if(urls.length){
              try{saved=await attachCover(m,urls)}catch(_){failed++}
            }
            if(!saved&&!hasCover(m)){
              try{const result=await discover(m);saved=result.saved;if(result.linked)itemChanged=true;if(result.error)failed++}catch(_){failed++}
            }
            if(saved){itemChanged=true;added++}
          }
        }catch(_){failed++}
        if(itemChanged){m.updated=Date.now();changed++}
        await sleep(450)
      }
      if(changed)save();
      window.ShelfSyncState.set('ae',failed>0);
      const parts=['Checked '+items.length+' novel'+(items.length===1?'':'s')+'.'];
      if(added)parts.push(added+' cover'+(added===1?'':'s')+' added');
      if(missing)parts.push(missing+' had no downloadable cover');
      if(ambiguous)parts.push(ambiguous+' need a title match review');
      if(unmatched)parts.push(unmatched+' had no confident match');
      if(failed)parts.push(failed+' source or storage failure'+(failed===1?'':'s'));
      if(!added&&!missing&&!ambiguous&&!unmatched&&!failed&&!changed)parts.push('Nothing new.');
      note.textContent=parts.join(' ')
    }catch(x){
      window.ShelfSyncState.set('ae',true);
      note.textContent='Novel sync stopped: '+((x&&x.message)||'unexpected error')+'. Earlier successful updates were kept.';
      if(changed)save()
    }finally{busy=false;window.ShelfSyncState.set('al',0);syncUI()}
  },true);

  /* ---- wording follows the page you are on ---- */
  const ui=() => {
    const n=nov(),al=$2('#al_b'),sy=$2('#sync_b'),h=$2('#lib .head h2');
    if(al) { const t=n? 'Find a webnovel':'Find on AniList'; al.title=t; al.setAttribute('aria-label',t) }
    if(sy&&n) { const t=(sy.title||'').replace(/AniList/g,'Kitsu / MyAnimeList'); sy.title=t; sy.setAttribute('aria-label',t) }
    if(h) h.textContent=window.TRK&&TRK.name()? TRK.name():'Your library'
  };
  const su0=syncUI; syncUI=function() { su0.apply(this,arguments); ui() };
  const dr0=draw; draw=function() { const r=dr0.apply(this,arguments); ui(); return r };
  ui()
})();
