/* Shelf service worker: offline app shell + cached libraries/fonts.
   Bump VER whenever you deploy a new index.html you want installed copies to drop old caches for. */

const VER='shelf-v12';

const SHELL=['./','./index.html','./manifest.json','./IMG_0708.png','./IMG_0709.png','./IMG_0710.png'];

const LIBS=[
  'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/fuse.js/7.0.0/fuse.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/Sortable/1.15.2/Sortable.min.js'
];

const HOSTS=['cdnjs.cloudflare.com','fonts.googleapis.com','fonts.gstatic.com'];


/**
 * Caches the app files so it works offline.
 *
 * Args:
 *   e (Event): The install event.
 */
self.addEventListener('install',e => {

  e.waitUntil((async () => {

    const c=await caches.open(VER);
    // allSettled: one unreachable file must not block installing the rest

    await Promise.allSettled([
      ...SHELL.map(u => c.add(new Request(u,{ cache: 'reload' }))),
      ...LIBS.map(u => c.add(new Request(u,{ mode: 'cors',credentials: 'omit' })))
    ]);

    await self.skipWaiting();

  })());

});


/**
 * Deletes caches from older versions.
 *
 * Args:
 *   e (Event): The activate event.
 */
self.addEventListener('activate',e => {

  e.waitUntil((async () => {

    for(const k of await caches.keys()) if(k.startsWith('shelf-')&&k!==VER) await caches.delete(k);

    await self.clients.claim();

  })());

});


/**
 * Answers requests: pages from the network first, other app files from the cache first.
 *
 * Args:
 *   e (Event): The fetch event.
 */
self.addEventListener('fetch',e => {

  const req=e.request,url=new URL(req.url);

  if(req.method!=='GET'||url.pathname.startsWith('/.netlify/')) return;

  // Page loads: network first (so updates arrive), 4s timeout, then the cached app.

  if(req.mode==='navigate') {

    e.respondWith((async () => {

      const cached=() => caches.match('index.html').then(r => r||caches.match('./'));

      try {

        const r=await Promise.race([
          fetch(req),
          new Promise((_,no) => setTimeout(() => no(new Error('timeout')),4000))
        ]);

        if(r&&r.ok) {
          const cp=r.clone();
          caches.open(VER).then(c => c.put('index.html',cp));
        }

        return r.ok? r:(await cached())||r;

      } catch(_) {

        return (await cached())||Response.error();

      }

    })());

    return;

  }

  // Everything else we host or depend on: cached copy now, refresh in the background.

  if(url.origin===location.origin||HOSTS.includes(url.hostname)) {

    e.respondWith((async () => {

      const hit=await caches.match(req);

      const net=fetch(req).then(r => {

        if(r&&(r.ok||r.type==='opaque')) {
          const cp=r.clone();
          caches.open(VER).then(c => c.put(req,cp));
        }

        return r;

      }).catch(() => hit);

      if(hit) {
        e.waitUntil(net);
        return hit;
      }

      return net;

    })());

  }

});
