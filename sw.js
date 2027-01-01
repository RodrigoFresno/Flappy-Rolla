const CACHE='flappy-rola-v37';
const ICONS=["icon.png","apple-touch-icon.png","data-v37.js?v=37"]; // v37 logos HD precacheados
self.addEventListener('install',e=>{
  // Pre-cache sem HTTP cache: nao guardar um index velho ja na instalacao.
  // O index e baixado uma vez so e guardado nas duas chaves ('./' e
  // 'index.html'): sao ~2,8 MB com as imagens embutidas, baixar duas
  // vezes so disputa banda com o jogo aberto.
  e.waitUntil(caches.open(CACHE).then(c=>Promise.all([
    fetch('index.html',{cache:'no-store'}).then(res=>{
      if(res.ok)return Promise.all([c.put('index.html',res.clone()),c.put('./',res)]);
    }).catch(()=>{}),
    Promise.all(ICONS.map(u=>
      fetch(u,{cache:'no-store'}).then(res=>{if(res.ok)return c.put(u,res);}).catch(()=>{})
    ))
  ])).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return;
  const url=new URL(e.request.url);
  if(url.pathname.endsWith('.mp3'))return; // sons sempre da rede, sem interceptar
  if(/video-v23-\d+\.txt$/.test(url.pathname))return; // chunks do video: rede, sem cache
  const isPage=e.request.mode==='navigate'||url.pathname.endsWith('/')||url.pathname.endsWith('/index.html');
  if(isPage){
    // Stale-while-revalidate na pagina: responde NA HORA com o cache, o
    // jogo abre instantaneo e jogavel; a versao nova e buscada em segundo
    // plano (no-store fura o HTTP cache do GitHub Pages), atualiza o cache
    // e entra na abertura seguinte. A v8 era network-first: obrigava
    // baixar os ~2,8 MB do index antes de desenhar qualquer coisa e o
    // iPhone ficava so no fundo azul, sem jogo e sem toque. Sem cache
    // (primeira visita), ai sim espera a rede.
    const network=fetch(e.request.url,{cache:'no-store',credentials:'same-origin'}).then(res=>{
      if(res.ok){
        const copy1=res.clone(),copy2=res.clone();
        caches.open(CACHE).then(c=>{c.put(e.request,copy1);c.put('index.html',copy2);});
      }
      return res;
    });
    e.waitUntil(network.catch(()=>{}));
    e.respondWith(caches.match(e.request,{ignoreSearch:true})
      .then(r=>r||caches.match('index.html',{ignoreSearch:true}))
      .then(r=>r||caches.match('./',{ignoreSearch:true}))
      .then(r=>r||network));
    return;
  }
  // Icones e demais arquivos: cache-first.
  e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request).then(res=>{
    if(res.ok){const copy=res.clone();caches.open(CACHE).then(c=>c.put(e.request,copy));}
    return res;
  })));
});
