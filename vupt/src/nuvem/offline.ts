/** Liga a cópia do app no aparelho, para ele abrir sem internet. Ninguém chama isto ainda: o app atual continua igual. */
export async function ligaOffline() { if (!('serviceWorker' in navigator)) return false; await navigator.serviceWorker.register('/sw.js'); return true; }
/** Desfaz tudo, se algum dia precisar voltar atrás. */
export async function desligaOffline() { for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for (const k of await caches.keys()) if (k.startsWith('vupt-')) await caches.delete(k); }
/** Sincroniza ao abrir, ao voltar a internet e a cada minuto com a tela visível. De fundo não pergunta nada: é o que mais gasta no plano. */
export function mantemEmDia(sincroniza: (inteira?: boolean) => Promise<void>, ms = 60e3) {
  let t: any, parado = false; const vai = (i = false) => sincroniza(i).catch(() => { /* sem internet: tenta na próxima */ });
  const laco = () => { clearInterval(t); if (!parado && document.visibilityState === 'visible') { vai(); t = setInterval(vai, ms); } }, volta = () => { vai(); };
  vai(true); t = setInterval(vai, ms); document.addEventListener('visibilitychange', laco); addEventListener('online', volta);
  return () => { parado = true; clearInterval(t); document.removeEventListener('visibilitychange', laco); removeEventListener('online', volta); };
}
