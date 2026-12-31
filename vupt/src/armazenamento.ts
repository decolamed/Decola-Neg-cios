/** Quanto a base ocupa e com o quê. Mede o que está guardado de verdade; não estima nada de outros aparelhos. */
import type { Estado } from './nucleo';
/** Os navegadores guardam cerca de 5 MB por site (5.242.880 caracteres). */
export const LIMITE = 5 * 1024 * 1024;
export type Situacao = 'folga' | 'atencao' | 'cheio';
export const situacaoDe = (usado: number, limite = LIMITE): Situacao => { const p = usado / limite; return p >= .85 ? 'cheio' : p >= .6 ? 'atencao' : 'folga'; };
export const tamanho = (n: number) => n >= 1048576 ? (n / 1048576).toFixed(1).replace('.', ',') + ' MB' : n >= 1024 ? Math.round(n / 1024) + ' KB' : n ? 'menos de 1 KB' : '0 KB';
/** Peso das fotos dentro de um pedaço da base (elas ficam como texto que começa em data:). */
const fotos = (x: unknown): number => typeof x === 'string' ? (x.startsWith('data:') ? x.length : 0) : Array.isArray(x) ? x.reduce((a: number, y) => a + fotos(y), 0) : x && typeof x === 'object' ? Object.values(x).reduce((a: number, y) => a + fotos(y), 0) : 0;
const peso = (x: unknown) => x === undefined ? 0 : JSON.stringify(x).length;
export interface Medida { total: number; tipos: { n: string; b: number; q: number }[]; lojas: { id: string; nome: string; b: number; fotos: number }[] }
export function mede(s: Estado): Medida {
  const e = s as any, total = peso(s), f = fotos(s), sem = (k: string) => peso(e[k]) - fotos(e[k]), n = (k: string) => Array.isArray(e[k]) ? e[k].length : 0;
  const G: [string, string[]][] = [['Produtos', ['produtos']], ['Pedidos e vendas', ['pedidos', 'vendas']], ['Lojas', ['lojas']], ['Vitrines', ['vitrines']], ['Pessoas e entregadores', ['pessoas', 'entregadores']], ['Avisos e registro de ações', ['avisos', 'registro']]];
  const tipos = [{ n: 'Fotos', b: f, q: (JSON.stringify(s).match(/"data:/g) || []).length }, ...G.map(([r, ks]) => ({ n: r, b: ks.reduce((a, k) => a + sem(k), 0), q: ks.reduce((a, k) => a + n(k), 0) }))];
  tipos.push({ n: 'Outros dados', b: Math.max(0, total - tipos.reduce((a, t) => a + t.b, 0)), q: 0 });
  const lojas = s.lojas.map(l => { const d = [l, ...Object.values(e).flatMap(v => Array.isArray(v) ? v.filter(x => x && typeof x === 'object' && x.loja === l.id) : [])]; return { id: l.id, nome: l.nome, b: peso(d), fotos: fotos(d) }; }).sort((a, b) => b.b - a.b);
  return { total, tipos: tipos.filter(t => t.b > 2).sort((a, b) => b.b - a.b), lojas };
}
