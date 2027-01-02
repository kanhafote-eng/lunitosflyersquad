/* MondQuest service worker (build 66).
   Makes the game open fast and work as an installed app. The web version in the browser keeps working as before.
   - The page itself (index.html) and config.js: always from the network when there is one, the saved copy when offline.
   - The game's files (app.js, styles, pictures): from the saved copy at once, refreshed in the background.
     They carry ?v=N, so a new build gets new files.
   - Nothing from other sites (map tiles, the circus server, address search) is stored here. */
const CACHE='mq-66';   // change with every build (?v=N)
const SHELL=['./','index.html','config.js','manifest.webmanifest','assets/icon-192.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL).catch(()=>{})).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('mq-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);
  if(u.origin!==self.location.origin)return;
  if(/\/(admin|staff|check)\.html$/.test(u.pathname))return;
  const fresh=r.mode==='navigate'||/\/(index\.html|config\.js|sw\.js)?$/.test(u.pathname)||u.pathname.endsWith('/config.js');
  if(fresh){e.respondWith(fetch(r).then(res=>{if(res.ok){const cp=res.clone();caches.open(CACHE).then(c=>c.put(r.mode==='navigate'?'index.html':r,cp))}return res}).catch(()=>caches.match(r.mode==='navigate'?'index.html':r).then(m=>m||caches.match('./'))));return}
  e.respondWith(caches.open(CACHE).then(c=>c.match(r).then(hit=>{const net=fetch(r).then(res=>{if(res.ok&&res.type==='basic')c.put(r,res.clone());return res}).catch(()=>hit);return hit||net})))});
