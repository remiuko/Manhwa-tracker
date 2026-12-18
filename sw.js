/* Shelf service worker: offline app shell + cached libraries/fonts.
   Bump VER whenever you change SHELL or LIBS, or any file other than index.html. */

const VER='shelf-v16';

const SHELL=['./','./index.html','./manifest.json','./IMG_0708.png','./IMG_0709.png','./IMG_0710.png'];

const LIBS=[
  'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/fuse.js/7.0.0/fuse.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/Sortable/1.15.2/Sortable.min.js'
];

const HOSTS=['cdnjs.cloudflare.com','fonts.googleapis.com','fonts.gstatic.com'];

const PAGE_KEY='./index.html';


/** Pre-caches the app shell and libraries. One failed file must not block the rest. */
self.addEventListener('install',e => {
  e.waitUntil((async () => {
    const c=await caches.open(VER);
    await Promise.allSettled([
      ...SHELL.map(u => c.add(new Request(u,{ cache: 'reload' }))),
      ...LIBS.map(u => c.add(new Request(u,{ mode: 'cors',credentials: 'omit' })))
    ]);
    await self.skipWaiting();
  })());
});


/** Deletes caches from older versions and takes control of open pages. */
self.addEventListener('activate',e => {
  e.waitUntil((async () => {
    for(const k of await caches.keys()) if(k.startsWith('shelf-')&&k!==VER) await caches.delete(k);
    await self.clients.claim();
  })());
});


/** Page loads: network first. With a saved copy, give up after 2.5s so a weak signal doesn't stall launch. */
async function page(req) {
  const cache=await caches.open(VER);
  const saved=await cache.match(PAGE_KEY,{ ignoreSearch: true })||await cache.match('./',{ ignoreSearch: true });
  const net=fetch(req).then(r => {
    if(r&&r.ok) cache.put(PAGE_KEY,r.clone());
    return r;
  });
  if(!saved) return net.catch(() => Response.error());
  try {
    const r=await Promise.race([net,new Promise((_,no) => setTimeout(() => no(new Error('timeout')),2500))]);
    return r.ok? r:saved;
  } catch(_) {
    net.catch(() => {});   // let the late request finish quietly and refresh the cache
    return saved;
  }
}

/** Everything else we host or depend on: cached copy now, refreshed in the background. */
async function asset(e) {
  const req=e.request,hit=await caches.match(req);
  const net=fetch(req).then(r => {
    if(r&&(r.ok||r.type==='opaque')) {
      const cp=r.clone();
      caches.open(VER).then(c => c.put(req,cp));
    }
    return r;
  }).catch(() => hit||Response.error());
  if(hit) { e.waitUntil(net); return hit }
  return net;
}

self.addEventListener('fetch',e => {
  const req=e.request,url=new URL(req.url);
  if(req.method!=='GET'||url.pathname.startsWith('/.netlify/')) return;
  if(req.mode==='navigate') { e.respondWith(page(req)); return }
  if(url.origin===location.origin||HOSTS.includes(url.hostname)) e.respondWith(asset(e));
});
