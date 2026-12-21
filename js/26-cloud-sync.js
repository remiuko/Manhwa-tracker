/* Shelf cloud sync (Supabase). Local-first: IndexedDB stays the app's store. Syncs titles and covers. */
(() => {
  const URL_='https://puryxaeqlbyetblezbir.supabase.co',PUB='sb_publishable_CzMcFAo-DSJ7G0i6uWspxQ_sTj6HdvX';
  const LIB='data/users/me/shelf',COV=LIB+'/covers/',SES='shelf.cloud.session',META='shelf.cloud.meta';
  const get=k=>{try{return JSON.parse(localStorage.getItem(k))}catch(_){return null}};
  const put=(k,v)=>v?localStorage.setItem(k,JSON.stringify(v)):localStorage.removeItem(k);
  let busy=false,status='';

  const say=t=>{status=t;const e=document.getElementById('cl_status');if(e)e.textContent=t};
  async function call(path,{method='GET',body,token,prefer}={}){
    const h={apikey:PUB,'Content-Type':'application/json'};
    if(token)h.Authorization='Bearer '+token;
    if(prefer)h.Prefer=prefer;
    const r=await fetch(URL_+path,{method,headers:h,body:body&&JSON.stringify(body)});
    const t=await r.text(),j=t?JSON.parse(t):null;
    if(!r.ok)throw new Error(j?.msg||j?.message||j?.error_description||'Request failed ('+r.status+')');
    return j;
  }
  const keep=j=>put(SES,{access:j.access_token,refresh:j.refresh_token,exp:Date.now()+j.expires_in*1000,email:j.user.email,id:j.user.id});
  async function token(){
    let s=get(SES);
    if(!s)return null;
    if(Date.now()>s.exp-60000){keep(await call('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:{refresh_token:s.refresh}}));s=get(SES)}
    return s.access;
  }

  const hash=s=>{let h=5381;for(let i=0;i<s.length;i++)h=(h*33^s.charCodeAt(i))>>>0;return h+':'+s.length};
  const keyOf=m=>(m.kind||'')+'|'+String(m.title||'').trim().toLowerCase();
  function merge(a,b){
    const map=new Map(a.map(m=>[keyOf(m),m]));
    b.forEach(m=>{const o=map.get(keyOf(m));if(!o||(+m.updated||0)>(+o.updated||0))map.set(keyOf(m),m)});
    return [...map.values()];
  }
  const readLib=async()=>(await run('readonly',o=>o.get(LIB)))?.items||null;
  const writeLib=items=>run('readwrite',o=>o.put({items},LIB));

  async function covers(t){
    const range=IDBKeyRange.bound(COV,COV+'\uffff');
    const local=(await run('readonly',o=>o.getAllKeys(range))).map(k=>k.slice(COV.length)).filter(k=>!k.includes('_th'));
    const remote=[];
    for(let from=0;;from+=1000){
      const page=await call(`/rest/v1/shelf_docs?select=path&path=like.cover/*&order=path&limit=1000&offset=${from}`,{token:t});
      remote.push(...page.map(r=>r.path.slice(6)));
      if(page.length<1000)break;
    }
    let got=0;
    for(const k of local.filter(k=>!remote.includes(k))){
      say('Uploading covers…');
      const v=await run('readonly',o=>o.get(COV+k));
      await call('/rest/v1/shelf_docs?on_conflict=user_id,path',{method:'POST',token:t,prefer:'resolution=merge-duplicates',body:{path:'cover/'+k,data:v}});
    }
    for(const k of remote.filter(k=>!local.includes(k))){
      say('Downloading covers…');
      const [r]=await call('/rest/v1/shelf_docs?select=data&path=eq.'+encodeURIComponent('cover/'+k),{token:t});
      if(r){await run('readwrite',o=>o.put(r.data,COV+k));got++}
    }
    return got;
  }

  async function sync(manual){
    if(busy||!get(SES)||!navigator.onLine)return;
    busy=true;
    try{
      const t=await token(),id=get(SES).id;
      let meta=get(META);
      if(meta?.id!==id)meta={id};
      const local=await readLib();
      const [row]=await call('/rest/v1/shelf_docs?select=data,updated_at&path=eq.library',{token:t});
      const dirty=!!local&&hash(JSON.stringify(local))!==meta.hash;
      const changed=!!row&&row.updated_at!==meta.at;
      let next=local,pulled=false,at=row?.updated_at;
      if(changed){next=dirty?merge(row.data.items,local):row.data.items;pulled=true}
      if(dirty&&(!changed||JSON.stringify(next)!==JSON.stringify(row.data.items))){
        /* update only if nobody else wrote since we read */
        const res=row
          ?await call('/rest/v1/shelf_docs?path=eq.library&updated_at=eq.'+encodeURIComponent(row.updated_at),{method:'PATCH',token:t,prefer:'return=representation',body:{data:{items:next}}})
          :await call('/rest/v1/shelf_docs',{method:'POST',token:t,prefer:'return=representation',body:{path:'library',data:{items:next}}});
        if(!res.length)return; /* try again next round */
        at=res[0].updated_at;
      }
      const got=await covers(t);
      if((pulled||got)&&manual!==true&&document.querySelector('dialog[open]'))return say('Changes found. Close this window to load them.');
      if(pulled){
        /* an edit made while we were syncing wins: leave it for the next round */
        if(JSON.stringify(await readLib())!==JSON.stringify(local))return;
        await writeLib(next);
      }
      if(next)put(META,{id,at,hash:hash(JSON.stringify(next))});
      say('Synced '+new Date().toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'}));
      if((pulled&&JSON.stringify(next)!==JSON.stringify(local))||got)location.reload();
    }catch(e){say('Sync failed: '+e.message)}
    finally{busy=false}
  }

  async function sign(up){
    const email=document.getElementById('cl_email').value.trim(),password=document.getElementById('cl_pass').value;
    if(!email||password.length<8)return say('Enter your email and a password of at least 8 characters.');
    try{
      say('Working…');
      const j=await call(up?'/auth/v1/signup':'/auth/v1/token?grant_type=password',{method:'POST',body:{email,password}});
      if(!j.access_token)return say('Check your email and tap the confirm link (the page it opens may fail to load, that is fine). Then sign in here.');
      keep(j);draw_();sync(true);
    }catch(e){say(e.message)}
  }

  let host=null;
  function draw_(){
    if(!host?.isConnected)return;
    const s=get(SES);
    host.innerHTML='<h3>Cloud sync</h3>'+(s
      ?'<p>Signed in.</p><button type="button" id="cl_now" class="main">Sync now</button> <button type="button" id="cl_out">Sign out</button>'
      :'<input id="cl_email" type="email" autocomplete="username" placeholder="Email" aria-label="Email"> <input id="cl_pass" type="password" autocomplete="current-password" placeholder="Password (8+ characters)" aria-label="Password"> <button type="button" id="cl_in" class="main">Sign in</button> <button type="button" id="cl_up">Create account</button>')
      +'<p id="cl_status" role="status"></p>';
    say(status);
    const on=(i,f)=>{const b=host.querySelector('#'+i);if(b)b.onclick=f};
    on('cl_in',()=>sign(false));on('cl_up',()=>sign(true));on('cl_now',()=>sync(true));
    on('cl_out',()=>{put(SES,null);status='';draw_()});
  }
  window.cloudPanel=el=>{host=document.createElement('section');host.id='cl_box';el.appendChild(host);draw_()};

  addEventListener('load',sync);
  addEventListener('online',sync);
  document.addEventListener('visibilitychange',sync);
  setInterval(()=>{if(!document.hidden)sync()},30000);
})();
