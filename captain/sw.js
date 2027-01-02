/* Opens the app at once, even on weak signal: the files come from the phone, and a new version is fetched in the background for the next time.
   Change the number in C whenever any of these files change. Attendance itself is never cached here. */
const C='bb-captain-7',FILES=['./','app.js','manifest.webmanifest','icon-192.png','../app/config.js','../app/fast.js','../app/tap.js','../app/place.js','../app/club.js','../app/jsQR.js','../app/logo.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('bb-captain-')&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET'||new URL(r.url).origin!==location.origin)return;
  e.respondWith(caches.open(C).then(c=>c.match(r.mode==='navigate'?'./':r,{ignoreSearch:true})).then(x=>x||fetch(r)));
});
