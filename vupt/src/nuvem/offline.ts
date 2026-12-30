/** Liga a cópia do app no aparelho, para ele abrir sem internet. Só é chamada quando há servidor. */
export async function ligaOffline() { if (!('serviceWorker' in navigator)) return false; await navigator.serviceWorker.register('/sw.js'); await navigator.serviceWorker.ready;
  // na primeira visita os arquivos chegaram antes da cópia existir: guarda os que já estão em uso, para abrir sem internet desde já
  const c = await caches.open('vupt-1'), u = [...new Set(performance.getEntriesByType('resource').map(x => new URL(x.name)).filter(x => x.origin === location.origin && /\.(js|css|png|jpg|webp|webmanifest)$/.test(x.pathname)).map(x => x.pathname))];
  await Promise.all(u.map(async x => { if (!await c.match(x)) await c.add(x).catch(() => { /* fica para a próxima */ }); })); return true; }
/** Desfaz tudo, se algum dia precisar voltar atrás. */
export async function desligaOffline() { for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for (const k of await caches.keys()) if (k.startsWith('vupt-')) await caches.delete(k); }
