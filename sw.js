const cacheName='myverse-cloud-shell-v10';
const shell=['./','./index.html','./view-state.js','./cm-identity.js','./reply-tools.js','./reply-recovery.mjs','./sync-config.js','./sync.mjs','./codec.mjs','./manifest.webmanifest','./icon-192.png','./icon-512.png'];
const base=new URL(self.registration.scope);
const paths=new Set(shell.map(file=>new URL(file,base).pathname));
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(cacheName).then(c=>c.addAll(shell.map(url=>new Request(url,{cache:'reload'})))));
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for(const name of await caches.keys())if(name.startsWith('myverse-cloud-shell-')&&name!==cacheName)await caches.delete(name);
    await self.clients.claim();
  })());
});
self.addEventListener('fetch',event=>{
  const request=event.request,url=new URL(request.url);
  if(request.method!=='GET'||url.origin!==base.origin||!paths.has(url.pathname))return;
  event.respondWith((async()=>{
    const cache=await caches.open(cacheName);
    const match=new URL(url.pathname,base);
    try{
      const response=await fetch(request);
      if(response.ok)await cache.put(match,response.clone());
      return response;
    }catch(error){
      return (await cache.match(match))||(request.mode==='navigate'&&await cache.match('./'))||Response.error();
    }
  })());
});
