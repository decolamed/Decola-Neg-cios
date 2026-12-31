/** Guarda o estado no aparelho e avisa as telas. Outra aba aberta recebe na hora. */
import { useSyncExternalStore, useEffect, useState } from 'react';
import { type Estado, type Membro, type Loja, relogio, Erro, pode, DIA } from './nucleo';
import { exemplo, PONTOS } from './exemplo';
const CH = 'vupt-demo-4';
// bases de versões antigas da demonstração: o app não lê mais e elas só ocupam o espaço do aparelho
try { ['vupt-demo', 'vupt-demo-1', 'vupt-demo-2', 'vupt-demo-3'].forEach(k => localStorage.removeItem(k)); } catch { /* sem armazenamento */ }
let mem: Estado; const ouvintes = new Set<() => void>();
const ler = (): Estado | null => { try { const t = localStorage.getItem(CH); return t ? JSON.parse(t) : null; } catch { return null; } };
const gravar = () => { try { localStorage.setItem(CH, JSON.stringify(mem)); } catch { recado('Este aparelho está sem espaço. As últimas mudanças somem ao fechar.', true); } };
mem = ler() || exemplo(Date.now());
// quem já testava antes do mapa real ganha o ponto das lojas de exemplo
mem.lojas.forEach(l => { if (l.geo === undefined && PONTOS[l.id]) l.geo = PONTOS[l.id]; });
// cada aba lembra o próprio perfil, para testar cliente e loja lado a lado
try { const e = sessionStorage.getItem('vupt-eu'); if (e !== null) mem.eu = e || null; } catch { /* sem armazenamento */ }
const lembraEu = () => { try { sessionStorage.setItem('vupt-eu', mem.eu || ''); } catch { /* sem armazenamento */ } };
gravar();
const solta = () => ouvintes.forEach(f => f());
try { addEventListener('storage', e => { if (e.key === CH) { const n = ler(); if (n) { const eu = mem.eu, c = mem.carrinho; mem = { ...n, eu, carrinho: c }; solta(); } } }); } catch { /* sem armazenamento */ }
export const agora = () => Date.now() + mem.desvio;
export const estado = () => mem;
/** Executa uma regra. Se ela recusar, nada muda e a pessoa vê o motivo. */
export function faz<T>(f: (s: Estado, t: number) => T, ok?: string): T | undefined {
  const c = structuredClone(mem); try { const r = f(c, agora()); mem = c; lembraEu(); gravar(); solta(); if (ok) recado(ok); return r; } catch (e) { if (e instanceof Erro) { recado(e.message, true); return undefined; } throw e; }
}
export const useEstado = () => useSyncExternalStore(f => { ouvintes.add(f); return () => ouvintes.delete(f); }, () => mem);
export const reinicia = () => { mem = exemplo(Date.now()); lembraEu(); gravar(); solta(); };
export function useAgora(ms = 1000) { const [, s] = useState(0); useEffect(() => { const i = setInterval(() => s(x => x + 1), ms); return () => clearInterval(i); }, [ms]); return agora(); }
setInterval(() => { const c = structuredClone(mem); if (relogio(c, agora())) { mem = c; gravar(); solta(); } }, 1000);
export const eu = (s: Estado): Membro | null => s.pessoas.find(p => p.id === s.eu) || null;
export const minhaLoja = (s: Estado): Loja | null => { const m = eu(s); return (m?.loja && s.lojas.find(l => l.id === m.loja)) || null; };
export const possoEu = (o: string) => pode(eu(mem), o);
export const codigo4 = () => { const a = new Uint16Array(1); crypto.getRandomValues(a); return String(1000 + a[0] % 9000); };
/* recados na tela */
let rec: { t: string; erro?: boolean; k: number } | null = null, rt: any; const ro = new Set<() => void>();
export function recado(t: string, erro = false) { rec = { t, erro, k: Date.now() }; ro.forEach(f => f()); clearTimeout(rt); rt = setTimeout(() => { rec = null; ro.forEach(f => f()); }, erro ? 5000 : 3000); }
export const useRecado = () => useSyncExternalStore(f => { ro.add(f); return () => ro.delete(f); }, () => rec);
/* datas */
export const dataHora = (t: number) => { const d = new Date(t), h = new Date(agora()), hm = d.getHours() + 'h' + String(d.getMinutes()).padStart(2, '0'); const dias = Math.round((new Date(h.getFullYear(), h.getMonth(), h.getDate()).getTime() - new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()) / DIA); return dias === 0 ? 'hoje, ' + hm : dias === 1 ? 'ontem, ' + hm : dias === -1 ? 'amanhã, ' + hm : d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) + ', ' + hm; };
export const data = (t: number) => new Date(t).toLocaleDateString('pt-BR');
export const relogioTxt = (ms: number) => { const s = Math.max(0, Math.ceil(ms / 1000)); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
export const inicioDoDia = (t: number) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
