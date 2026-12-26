const cacheName='harbour-shell-10'
self.oninstall=e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(['./','index.html','manifest.webmanifest','icon.svg','icon-192.png','icon-512.png','icon-maskable.png','apple-touch-icon.png','family-sync.js','family-config.js','family-chat.js'])).then(()=>self.skipWaiting()))
self.onactivate=e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('harbour-shell-')&&k!==cacheName).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))
self.onfetch=e=>{
 const r=e.request
 if(r.method!=='GET'||!r.url.startsWith(self.registration.scope)||r.url.includes('bulletins.json'))return
 const k=r.mode==='navigate'?(new URL(r.url).pathname.endsWith('/map.html')?'./map.html':'./'):r
 e.respondWith((async()=>{const c=await caches.open(cacheName)
 try{const a=await fetch(r,{cache:'no-cache',signal:AbortSignal.timeout(6000)})
 if(!a.ok)throw Error()
 await c.put(k,a.clone());return a}catch{return await c.match(k)||await caches.match(k)||Response.error()}})())
}
