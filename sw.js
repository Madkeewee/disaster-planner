const cacheName='harbour-shell-1'
self.oninstall=e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(['./','manifest.webmanifest','icon.svg'])).then(()=>self.skipWaiting()))
self.onactivate=e=>e.waitUntil(self.clients.claim())
self.onfetch=e=>{
 const r=e.request
 if(!r.url.startsWith(self.registration.scope)||r.url.includes('bulletins.json'))return
 const k=r.mode==='navigate'?'./':r
 e.respondWith((async()=>{const c=await caches.open(cacheName)
 try{const a=await fetch(r,{cache:'no-cache',signal:AbortSignal.timeout(6000)})
 if(!a.ok)throw Error()
 await c.put(k,a.clone());return a}catch{return await c.match(k)||Response.error()}})())
}