const CACHE='flappy-rola-v8';
const ASSETS=["./","index.html","icon.png","apple-touch-icon.png"];
self.addEventListener('install',e=>{
  // Pre-cache sem HTTP cache: nao guardar um index velho ja na instalacao.
  e.waitUntil(caches.open(CACHE).then(c=>Promise.all(ASSETS.map(u=>
    fetch(u,{cache:'no-store'}).then(res=>{if(res.ok)return c.put(u,res);}).catch(()=>{})
  ))).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return;
  const url=new URL(e.request.url);
  if(url.pathname.endsWith('.mp3'))return; // sons sempre da rede, sem interceptar
  const isPage=e.request.mode==='navigate'||url.pathname.endsWith('/')||url.pathname.endsWith('/index.html');
  if(isPage){
    // Network-first na pagina: toda abertura pega a versao publicada mais
    // nova (no-store fura tambem o HTTP cache do GitHub Pages), atualiza o
    // cache e so cai para o cache se estiver offline. Cache-first aqui
    // fazia a abertura mostrar a versao anterior e a nova so na seguinte.
    e.respondWith(fetch(e.request.url,{cache:'no-store',credentials:'same-origin'}).then(res=>{
      if(res.ok){
        const copy1=res.clone(),copy2=res.clone();
        caches.open(CACHE).then(c=>{c.put(e.request,copy1);c.put('index.html',copy2);});
      }
      return res;
    }).catch(()=>caches.match(e.request,{ignoreSearch:true})
      .then(r=>r||caches.match('index.html',{ignoreSearch:true}))
      .then(r=>r||caches.match('./',{ignoreSearch:true}))));
    return;
  }
  // Icones e demais arquivos: cache-first.
  e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request).then(res=>{
    if(res.ok){const copy=res.clone();caches.open(CACHE).then(c=>c.put(e.request,copy));}
    return res;
  })));
});
