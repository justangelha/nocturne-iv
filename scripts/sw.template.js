const PREFIX='nocturne-iv:'+self.registration.scope+':';
const CACHE=PREFIX+'__VERSION__';
const FILES=__FILES__;
const ROOT=new URL('./',self.registration.scope);
const STATIC=new Set(FILES.map(path=>new URL(path,ROOT).href));
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE);
    await cache.addAll(FILES.map(path=>new Request(new URL(path,ROOT),{cache:'reload'})));
  })());
});
self.addEventListener('message',event=>{
  if(event.data==='activate' && event.source?.url.startsWith(ROOT.href)) event.waitUntil(self.skipWaiting());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    const entries=await caches.keys();
    await Promise.all(entries.filter(key=>key.startsWith(PREFIX)&&key!==CACHE).map(key=>caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET'||!request.url.startsWith(ROOT.href))return;
  if(request.mode==='navigate') {
    const target=new URL(request.url);
    if(target.pathname!==ROOT.pathname && target.pathname!==new URL('./index.html',ROOT).pathname)return;
    event.respondWith(caches.open(CACHE).then(async cache=>(await cache.match(new URL('./index.html',ROOT)))||fetch(request)));
    return;
  }
  if(STATIC.has(request.url)) event.respondWith(caches.open(CACHE).then(async cache=>(await cache.match(request))||fetch(request)));
});