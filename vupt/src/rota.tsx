import { useSyncExternalStore, type ReactNode, type CSSProperties } from 'react';
const f = new Set<() => void>(); const toca = () => f.forEach(x => x()); addEventListener('popstate', toca);
export const useCaminho = () => useSyncExternalStore(x => { f.add(x); return () => f.delete(x); }, () => location.pathname + location.search);
export function ir(p: string, troca = false) { if (p === location.pathname + location.search) return; history[troca ? 'replaceState' : 'pushState'](null, '', p); toca(); scrollTo(0, 0); }
export const volta = (p: string) => { if (history.length > 1 && document.referrer !== '') history.back(); else ir(p); };
export function A({ to, children, className, style, rotulo, atual }: { to: string; children: ReactNode; className?: string; style?: CSSProperties; rotulo?: string; atual?: boolean }) {
  return <a href={to} className={className} style={style} aria-label={rotulo} aria-current={atual ? 'page' : undefined} onClick={e => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); ir(to); }}>{children}</a>;
}
/** casa('/loja/:id', caminho) devolve os parametros ou null */
export function casa(m: string, c: string): Record<string, string> | null { const a = m.split('/'), b = c.split('?')[0].replace(/\/+$/, '').split('/'); if (a.length !== b.length) return null; const o: Record<string, string> = {}; for (let i = 0; i < a.length; i++) { if (a[i][0] === ':') { try { o[a[i].slice(1)] = decodeURIComponent(b[i]); } catch { return null; } } else if (a[i] !== b[i]) return null; } return o; }
export const busca = () => new URLSearchParams(location.search);
