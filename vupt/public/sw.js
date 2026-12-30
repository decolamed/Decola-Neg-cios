// Guarda só o que é do próprio site (tela, código, imagens). Dados, login e fotos da nuvem ficam em outro endereço e nunca passam por aqui.
const C = 'vupt-1';
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.add('/')).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('vupt-') && x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET' || u.origin !== location.origin) return;
  const guarda = (k, p) => { if (p.ok && p.type === 'basic') { const c = p.clone(); e.waitUntil(caches.open(C).then(x => x.put(k, c))); } return p; };
  // telas: internet primeiro, para a versão nova chegar logo; sem ela, a última guardada
  if (r.mode === 'navigate') e.respondWith(fetch(r).then(p => guarda('/', p)).catch(() => caches.match('/')));
  else e.respondWith(caches.match(r).then(a => u.pathname.startsWith('/assets/') && a ? a : fetch(r).then(p => guarda(r, p)).catch(() => a || Response.error())));
});
