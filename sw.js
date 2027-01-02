/* Rewind offline shell.
   VERSION and the ?v= suffixes below are kept in sync with the HTML entry and checks/web.sha256
   by checks/bump_version.py. HTML navigations go to the network first so a new release is picked
   up immediately; versioned code and assets are served cache-first. */
const VERSION='80';
const CACHE='rewind-v'+VERSION;
const PRECACHE=[
  './',
  './site/dist/',
  './site/dist/app.js?v=80',
  './site/dist/art.css?v=80',
  './site/dist/art.js?v=80',
  './site/dist/assets/0.webp',
  './site/dist/assets/1.webp',
  './site/dist/assets/10.webp',
  './site/dist/assets/11.webp',
  './site/dist/assets/12.webp',
  './site/dist/assets/13.webp',
  './site/dist/assets/14.webp',
  './site/dist/assets/15.webp',
  './site/dist/assets/2.webp',
  './site/dist/assets/3.webp',
  './site/dist/assets/4.webp',
  './site/dist/assets/5.webp',
  './site/dist/assets/6.webp',
  './site/dist/assets/7.webp',
  './site/dist/assets/8.webp',
  './site/dist/assets/9.webp',
  './site/dist/assets/favicon-32.png',
  './site/dist/assets/garden.webp',
  './site/dist/assets/icon-192.png',
  './site/dist/assets/icon-512.png',
  './site/dist/assets/icon.png',
  './site/dist/assets/pals.webp',
  './site/dist/assets/rewind.webp',
  './site/dist/audio.js?v=80',
  './site/dist/chrono-fx.css?v=80',
  './site/dist/chrono-fx.js?v=80',
  './site/dist/device.css?v=80',
  './site/dist/device.js?v=80',
  './site/dist/features.css?v=80',
  './site/dist/features.js?v=80',
  './site/dist/game.js?v=80',
  './site/dist/garden.js?v=80',
  './site/dist/i18n.js?v=80',
  './site/dist/index.html',
  './site/dist/jewels.js?v=80',
  './site/dist/levels.js?v=80',
  './site/dist/manifest.json',
  './site/dist/pals.css?v=80',
  './site/dist/pals.js?v=80',
  './site/dist/powers.css?v=80',
  './site/dist/powers.js?v=80',
  './site/dist/save.js?v=80',
  './site/dist/style.css?v=80',
  './site/dist/time.css?v=80',
  './site/dist/time.js?v=80'
];
self.addEventListener('install',event=>{
  event.waitUntil(
    caches.open(CACHE).then(cache=>cache.addAll(PRECACHE)).then(()=>self.skipWaiting())
  );
});
self.addEventListener('activate',event=>{
  event.waitUntil(
    caches.keys()
      .then(keys=>Promise.all(keys.filter(key=>key.startsWith('rewind-')&&key!==CACHE).map(key=>caches.delete(key))))
      .then(()=>self.clients.claim())
  );
});
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET')return;
  const url=new URL(request.url);
  if(url.origin!==self.location.origin)return;
  if(request.mode==='navigate'){
    event.respondWith(
      fetch(request,{cache:'no-cache'}).then(response=>{
        if(response&&response.ok){
          const copy=response.clone();
          caches.open(CACHE).then(cache=>cache.put(request,copy));
        }
        return response;
      }).catch(async()=>{
        const cache=await caches.open(CACHE);
        return (await cache.match(request,{ignoreSearch:true}))
          ||(await cache.match('./site/dist/index.html'))
          ||(await cache.match('./'));
      })
    );
    return;
  }
  event.respondWith(
    caches.match(request).then(hit=>hit||fetch(request).then(response=>{
      if(response&&response.ok&&response.type==='basic'){
        const copy=response.clone();
        caches.open(CACHE).then(cache=>cache.put(request,copy));
      }
      return response;
    }))
  );
});
