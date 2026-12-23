const PREFIX='nocturne-iv:'+self.registration.scope+':';
const CACHE=PREFIX+'__VERSION__';
const FILES=__FILES__;
const PORTRAITS=__PORTRAITS__;
const ROOT=new URL('./',self.registration.scope);
const STATIC=new Set([...FILES,...PORTRAITS].map(path=>new URL(path,ROOT).href));

async function cachePortraits(cache) {
  const response=await fetch(new URL('./assets/portrait-cache.json',ROOT),{cache:'reload'});
  if(!response.ok) throw new Error('Portrait package unavailable: '+response.status);
  const pack=await response.json();
  for(let offset=0;offset<PORTRAITS.length;offset+=24) {
    await Promise.all(PORTRAITS.slice(offset,offset+24).map(path=>{
      if(typeof pack?.[path]!=='string') throw new Error('Missing portrait: '+path);
      return cache.put(new URL(path,ROOT),new Response(pack[path],{headers:{'Content-Type':'image/svg+xml; charset=utf-8'}}));
    }));
  }
}
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE);
    try {
      await cache.addAll(FILES.map(path=>new Request(new URL(path,ROOT),{cache:'reload'})));
      await cachePortraits(cache);
    } catch (error) {
      await caches.delete(CACHE);
      throw error;
    }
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
