/* Offline-Unterstützung: App-Dateien zwischenspeichern, immer zuerst die neueste Version holen */
const CACHE='gym-tracker-v53';
const FILES=['./','index.html','db.js','seed.js','plans.json','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png'];
self.addEventListener('install',e=>{ e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate',e=>{ e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET' || u.origin!==location.origin) return;   // Skript, Open Food Facts usw. nicht cachen
  const req=new Request(u.href,{cache:'no-cache',credentials:'same-origin'});
  e.respondWith(fetch(req).then(r=>{ const cp=r.clone(); caches.open(CACHE).then(c=>c.put(e.request,cp)); return r; }).catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||caches.match('./'))));
});

/* Benachrichtigung antippen → App öffnen (Morgen Routine: direkt das Popup) */
self.addEventListener('notificationclick',e=>{
  e.notification.close(); const url=(e.notification.data&&e.notification.data.url)||'./';
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(cs=>{ const c=cs.find(x=>x.url.startsWith(self.registration.scope));
    if(c){ return (url!=='./'&&c.navigate?c.navigate(url):Promise.resolve(c)).then(x=>(x||c).focus()); } return self.clients.openWindow(url); }));
});

/* Morgen Routine: Hintergrund-Weckruf des Browsers (Periodic Background Sync) */
const pad2=n=>String(n).padStart(2,'0');
const dayStr=d=>d.getFullYear()+'-'+pad2(d.getMonth()+1)+'-'+pad2(d.getDate());
async function morningCheck(){
  const now=new Date(), h=now.getHours(), d=dayStr(now); if(h<5||h>=12) return;
  const c=await caches.open('gt-state');
  const st=await c.match('/rt-state').then(r=>r?r.json():null).catch(()=>null);
  if(st&&st.date===d&&st.status&&st.status!=='open') return;           // heute schon erledigt/ausgelassen
  const last=await c.match('/rt-notified').then(r=>r?r.text():'').catch(()=>'');
  if(last===d) return;                                                  // nur einmal pro Morgen
  await c.put('/rt-notified',new Response(d));
  return self.registration.showNotification('Morgen Routine',{body:'Guten Morgen! Golf Swings, Hüpfen, Gaumenübung, Wall Slides, Serratus Punch · ca. 6 min',tag:'gt-rt',icon:'icons/icon-192.png',badge:'icons/icon-192.png',data:{url:'./?rt=1'}});
}
self.addEventListener('periodicsync',e=>{ if(e.tag==='gt-morning') e.waitUntil(morningCheck()); });
