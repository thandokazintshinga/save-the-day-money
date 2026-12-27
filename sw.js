// keeps the pictures on the phone after the first visit, so they appear at once
const STORE="pics-3";self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==STORE).map(x=>caches.delete(x))))));
self.addEventListener("fetch",e=>{const u=new URL(e.request.url);if(e.request.method!=="GET"||u.origin!==location.origin||!u.pathname.includes("/img/"))return;
e.respondWith(caches.open(STORE).then(async c=>{const hit=await c.match(e.request),fresh=fetch(e.request).then(r=>{if(r.ok)c.put(e.request,r.clone());return r});if(hit){fresh.catch(()=>{});return hit}return fresh}))});
