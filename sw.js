// Hestia Studio : l'application fonctionne sans réseau et se met à jour dès qu'il revient.
// Réseau d'abord ; sans réponse au bout de 3,5 s (ou hors ligne), la copie enregistrée sur l'appareil.
const BUILD='ad02e6994d';
const CACHE='hestia-studio-v2';
const PETITS=['manifest.webmanifest','manifest-partenaire.webmanifest','icon-192.png','icon-512.png','icon-maskable-512.png','apple-touch-icon.png'];
const cle=u=>{const p=new URL(u,self.location).pathname;return p.endsWith('/')?p+'index.html':p};
// mise à jour : on recharge tout depuis le réseau ; première installation : on réutilise ce que le navigateur vient de charger
const frais=u=>fetch(self.registration.active?new Request(u,{cache:'reload'}):u);
const propre=r=>r.redirected?new Response(r.body,{status:r.status,statusText:r.statusText,headers:r.headers}):r;
const horsLigne=()=>new Response('<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Hestia Studio – hors ligne</title><body style="font:17px/1.5 system-ui,sans-serif;padding:32px;max-width:560px;margin:auto;color:#062238"><h1 style="font-size:24px">Hors ligne</h1><p>Cette page n’a pas encore été ouverte avec du réseau sur cet appareil. Ouvrez-la une première fois avec du réseau : elle fonctionnera ensuite sans.</p><p><a href="./" style="color:#b5501a">Retour à Hestia Studio</a></p></body></html>',{status:503,headers:{'Content-Type':'text/html; charset=utf-8'}});

self.addEventListener('install',e=>{e.waitUntil((async()=>{
  const c=await caches.open(CACHE);
  // les petits fichiers, les pages ouvertes en ce moment et celles déjà enregistrées : tout est rafraîchi
  const ouvertes=(await self.clients.matchAll({includeUncontrolled:true,type:'window'})).map(x=>cle(x.url));
  const connues=(await c.keys()).map(r=>cle(r.url));
  const pages=[...new Set([...ouvertes,...connues])].filter(p=>p.endsWith('.html'));
  await Promise.all([...PETITS.map(f=>cle(f)),...pages].map(p=>frais(p).then(r=>{if(r.ok)return c.put(p,propre(r))}).catch(()=>{})));
  await self.skipWaiting();
})())});

self.addEventListener('activate',e=>{e.waitUntil((async()=>{
  for(const k of await caches.keys())if(k.startsWith('hestia-studio-')&&k!==CACHE)await caches.delete(k);
  await self.clients.claim();
})())});

self.addEventListener('message',e=>{if(e.data&&e.data.type==='build?'&&e.source)e.source.postMessage({type:'build',build:BUILD})});

self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET')return;
  const u=new URL(r.url);if(u.origin!==self.location.origin||u.pathname.endsWith('/sw.js'))return;
  e.respondWith((async()=>{
    const c=await caches.open(CACHE),k=cle(r.url),nav=r.mode==='navigate';
    const copie=await c.match(k);
    const reseau=fetch(r).then(res=>{if(res&&res.ok)c.put(k,propre(res.clone()));return res});
    if(!copie){try{return propre(await reseau)}catch(err){return nav?horsLigne():Response.error()}}
    e.waitUntil(reseau.catch(()=>{}));
    const premier=await Promise.race([reseau.catch(()=>null),new Promise(ok=>setTimeout(()=>ok(null),3500))]);
    return premier&&premier.ok?propre(premier):copie;
  })());
});
