/** O mapa real de Campo Formoso em metros: ruas, busca do ponto mais perto, rota e onde cabem as casinhas. Sem tela e sem 3D. */
import dados from './campo-formoso';
export type Pt = [number, number];
/** `s` marca a estrada que sobe a serra: ela acompanha o relevo e não tem casas. */
export interface Via { t: number; n: string; p: Pt[]; w: number; s?: 1 }
export interface Area { t: string; n: string; p: Pt[] }
/** Tipos de via: 1 rodovia, 2 avenida, 3 principal, 4 rua, 5 calçadão, 6 acesso, 7 estrada de terra. `w` é metade da largura. */
const LARG = [0, 5, 4.6, 4.2, 3.6, 2.6, 2.3, 2];
const LAT = -10.5085, LON = -40.3205, KZ = 110600, KX = 111320 * Math.cos(LAT * Math.PI / 180);
export const paraXZ = (geo: string): Pt => { const [a, b] = geo.split(',').map(Number); return [(b - LON) * KX, (LAT - a) * KZ]; };
export const paraGeo = (x: number, z: number) => (LAT - z / KZ).toFixed(6) + ',' + (LON + x / KX).toFixed(6);
export const VIAS: Via[] = [], AREAS: Area[] = [], LINHAS: Area[] = [], MARCOS: { t: string; n: string; x: number; z: number }[] = [];
{ const l = dados.split('\n'), nomes = l[0].slice(2).split(';');
  for (const r of l.slice(1)) { const [k, t, n, c] = r.split('|'), v = c.split(' ').map(Number), p: Pt[] = []; for (let i = 0; i < v.length; i += 2) p.push(i ? [p[p.length - 1][0] + v[i], p[p.length - 1][1] + v[i + 1]] : [v[0], v[1]]); const nome = n ? nomes[+n] : ''; if (k === 'R') VIAS.push({ t: +t, n: nome, p, w: LARG[+t] }); else if (k === 'L') MARCOS.push({ t, n: nome, x: p[0][0], z: p[0][1] }); else (k === 'T' || k === 'S' ? LINHAS : AREAS).push({ t: k, n: nome, p }); } }
/* a subida da Serra do Cruzeiro: as estradas sem nome a leste da Avenida São José e o trecho final até o mirante */
for (const v of VIAS) if (!v.n && v.p.some(p => p[0] > 1000 && p[1] > 300)) v.s = 1;
VIAS.push({ t: 4, n: 'Subida da Serra do Cruzeiro', p: [[1285, 787], [1308, 764], [1326, 738], [1330, 706], [1322, 684]], w: 2.6, s: 1 });
export const LIMITE = { x0: -1375, x1: 1420, z0: -2000, z1: 1610 };
export const dentro = (x: number, z: number, folga = 0) => x > LIMITE.x0 - folga && x < LIMITE.x1 + folga && z > LIMITE.z0 - folga && z < LIMITE.z1 + folga;
/* trechos, com índice por quadrados de 40 m */
export interface Trecho { a: Pt; b: Pt; u: Pt; l: number; v: Via; i: number }
export const TRECHOS: Trecho[] = []; const Q = 40, grade = new Map<number, number[]>(), cel = (i: number, j: number) => (i + 500) * 1000 + j + 500;
for (const v of VIAS) for (let k = 1; k < v.p.length; k++) { const a = v.p[k - 1], b = v.p[k], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < .5) continue; const i = TRECHOS.push({ a, b, u: [(b[0] - a[0]) / l, (b[1] - a[1]) / l], l, v, i: TRECHOS.length }) - 1; for (let x = Math.floor((Math.min(a[0], b[0]) - 14) / Q); x <= Math.floor((Math.max(a[0], b[0]) + 14) / Q); x++) for (let z = Math.floor((Math.min(a[1], b[1]) - 14) / Q); z <= Math.floor((Math.max(a[1], b[1]) + 14) / Q); z++) { const c = cel(x, z), g = grade.get(c); if (g) g.push(i); else grade.set(c, [i]); } }
export interface Perto { d: number; x: number; z: number; s: Trecho; f: number }
/** Rua mais perto. `d` é a distância até a beirada (negativa quando está em cima dela). */
export function perto(x: number, z: number, raio = 1, ate = 6): Perto | null {
  let m: Perto | null = null; const ci = Math.floor(x / Q), cj = Math.floor(z / Q);
  for (let i = -raio; i <= raio; i++) for (let j = -raio; j <= raio; j++) for (const k of grade.get(cel(ci + i, cj + j)) || []) { const s = TRECHOS[k]; if (s.v.t > ate) continue; const f = Math.max(0, Math.min(s.l, (x - s.a[0]) * s.u[0] + (z - s.a[1]) * s.u[1])), X = s.a[0] + s.u[0] * f, Z = s.a[1] + s.u[1] * f, d = Math.hypot(x - X, z - Z) - s.v.w; if (!m || d < m.d) m = { d, x: X, z: Z, s, f }; }
  return m || (raio < 12 ? perto(x, z, raio < 3 ? 3 : 12, ate) : null);
}
/** Onde a frente de um prédio fica: na beira da rua mais perto, virada para ela. */
export function frente(x: number, z: number, folga = 2.4) { const p = perto(x, z, 1, 5); if (!p || p.d > 45) return { x, z, r: p ? Math.atan2(p.x - x, p.z - z) : 0, rua: p?.s.v.n || '', p }; let nx = -p.s.u[1], nz = p.s.u[0]; if ((x - p.x) * nx + (z - p.z) * nz < 0) { nx = -nx; nz = -nz; } const o = p.s.v.w + folga; return { x: p.x + nx * o, z: p.z + nz * o, r: Math.atan2(-nx, -nz), rua: p.s.v.n, p }; }
/** Nome da rua mais perto que tenha nome. */
export function ruaDe(x: number, z: number): string { let m = '', d = 70; const ci = Math.floor(x / Q), cj = Math.floor(z / Q); for (let i = -2; i < 3; i++) for (let j = -2; j < 3; j++) for (const k of grade.get(cel(ci + i, cj + j)) || []) { const s = TRECHOS[k]; if (!s.v.n) continue; const f = Math.max(0, Math.min(s.l, (x - s.a[0]) * s.u[0] + (z - s.a[1]) * s.u[1])), e = Math.hypot(x - s.a[0] - s.u[0] * f, z - s.a[1] - s.u[1] * f); if (e < d) { d = e; m = s.v.n; } } return m; }
const limpa = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\bav\b\.?/, 'avenida').replace(/\br\b\.?/, 'rua').replace(/\bdr\b\.?/, 'doutor').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
/** Ruas e lugares com nome, para a busca. */
export const NOMES: { n: string; x: number; z: number }[] = (() => { const m = new Map<string, { n: string; x: number; z: number; l: number }>(); for (const v of VIAS) if (v.n) { const l = v.p.reduce((a, p, i) => i ? a + Math.hypot(p[0] - v.p[i - 1][0], p[1] - v.p[i - 1][1]) : 0, 0), c = v.p[Math.floor(v.p.length / 2)], o = m.get(v.n); if (!o || l > o.l) m.set(v.n, { n: v.n, x: c[0], z: c[1], l }); } for (const a of AREAS) if (a.n && !m.has(a.n)) { const c = meio(a.p); m.set(a.n, { n: a.n, x: c[0], z: c[1], l: 0 }); } for (const a of MARCOS) if (a.n && !m.has(a.n)) m.set(a.n, { n: a.n, x: a.x, z: a.z, l: 0 }); return [...m.values()].sort((a, b) => a.n.localeCompare(b.n, 'pt')); })();
export function meio(p: Pt[]): Pt { let x = 0, z = 0; for (const q of p) { x += q[0]; z += q[1]; } return [x / p.length, z / p.length]; }
export const procura = (t: string) => { const q = limpa(t); return q.length < 2 ? [] : NOMES.filter(x => q.split(' ').every(w => limpa(x.n).includes(w))).slice(0, 8); };
/** Acha a rua escrita num endereço ("Rua Meireles, 40"). */
export const achaRua = (e: string) => { const q = limpa(e.split(/,|\d/)[0]); return q.length > 5 ? NOMES.find(x => limpa(x.n) === q) || null : null; };
export const naArea = (x: number, z: number, p: Pt[]) => { let d = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) d = !d; return d; };
/* cruzamentos ligados: serve para a rota e para os carros */
export const NOS: Pt[] = [], LIGA: { n: number; l: number; s: Trecho }[][] = []; export const noDe = (() => { const m = new Map<string, number>(); return (p: Pt) => { const k = p[0] + ' ' + p[1]; let i = m.get(k); if (i === undefined) { i = NOS.push(p) - 1; LIGA.push([]); m.set(k, i); } return i; }; })();
for (const s of TRECHOS) { const a = noDe(s.a), b = noDe(s.b); LIGA[a].push({ n: b, l: s.l, s }); LIGA[b].push({ n: a, l: s.l, s }); }
/** Caminho pelas ruas reais entre dois pontos. */
export function rota(x0: number, z0: number, x1: number, z1: number): Pt[] {
  const p = perto(x0, z0, 1, 6), q = perto(x1, z1, 1, 6); if (!p || !q) return [[x0, z0], [x1, z1]]; if (p.s === q.s) return [[p.x, p.z], [q.x, q.z]];
  const n = NOS.length, D = new Float64Array(n).fill(Infinity), A = new Int32Array(n).fill(-1), F = new Uint8Array(n), h: [number, number][] = [];
  const poe = (d: number, i: number) => { h.push([d, i]); let k = h.length - 1; while (k) { const u = (k - 1) >> 1; if (h[u][0] <= h[k][0]) break; [h[u], h[k]] = [h[k], h[u]]; k = u; } }, tira = () => { const r = h[0], f = h.pop()!; if (h.length) { h[0] = f; let k = 0; for (;;) { let m = k; for (const c of [2 * k + 1, 2 * k + 2]) if (c < h.length && h[c][0] < h[m][0]) m = c; if (m === k) break; [h[m], h[k]] = [h[k], h[m]]; k = m; } } return r; };
  const a = noDe(p.s.a), b = noDe(p.s.b), c = noDe(q.s.a), e = noDe(q.s.b); D[a] = p.f; D[b] = p.s.l - p.f; poe(D[a], a); poe(D[b], b);
  while (h.length) { const [d, i] = tira(); if (F[i]) continue; F[i] = 1; if (F[c] && F[e]) break; for (const g of LIGA[i]) { const v = d + g.l * (g.s.v.t > 5 ? 1.6 : 1); if (v < D[g.n]) { D[g.n] = v; A[g.n] = i; poe(v, g.n); } } }
  let k = D[c] + q.f < D[e] + q.s.l - q.f ? c : e; if (D[k] === Infinity) return [[p.x, p.z], [q.x, q.z]]; const r: Pt[] = [[q.x, q.z]]; for (; k >= 0; k = A[k]) r.unshift(NOS[k]); r.unshift([p.x, p.z]); return r;
}
/** Casinhas dos dois lados das ruas do miolo urbano. Devolve x, z, giro e modelo de cada uma. `fora` são círculos já ocupados (lojas, igrejas). */
export function casas(fora: [number, number, number][], modelos = 8, vagos: Pt[][] = []): Float32Array {
  const o: number[] = [], P = 9.2, C = 12, oc = new Map<number, [number, number, number][]>(), chave = (x: number, z: number) => cel(Math.floor(x / C), Math.floor(z / C)), mete = (x: number, z: number, r: number) => { const k = chave(x, z), g = oc.get(k); if (g) g.push([x, z, r]); else oc.set(k, [[x, z, r]]); };
  const grandes = fora.filter(f => f[2] > 6), cheias = [...AREAS.filter(a => a.t !== 'M').map(a => a.p), ...vagos].map(p => ({ p, x0: Math.min(...p.map(q => q[0])), x1: Math.max(...p.map(q => q[0])), z0: Math.min(...p.map(q => q[1])), z1: Math.max(...p.map(q => q[1])) }));
  const den = new Map<number, number>(), B = 110; for (const s of TRECHOS) if (s.v.t < 6) { const k = cel(Math.floor((s.a[0] + s.b[0]) / 2 / B), Math.floor((s.a[1] + s.b[1]) / 2 / B)); den.set(k, (den.get(k) || 0) + s.l); }
  const urb = (x: number, z: number) => { let t = 0; const i = Math.floor(x / B), j = Math.floor(z / B); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) t += den.get(cel(i + a, j + b)) || 0; return t > 620; };
  let sem = 7; const acaso = () => (sem = sem * 16807 % 2147483647) / 2147483647;
  for (const s of TRECHOS) { if (s.v.t > 4 || s.v.s || !urb((s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2)) continue; const n = Math.max(1, Math.round(s.l / P)), pas = s.l / n; if (s.l < 5) continue;
    for (const l of [-1, 1]) for (let i = 0; i < n; i++) { const f = (i + .5) * pas, nx = -s.u[1] * l, nz = s.u[0] * l, X = s.a[0] + s.u[0] * f + nx * (s.v.w + 1.9), Z = s.a[1] + s.u[1] * f + nz * (s.v.w + 1.9), x = X + nx * 4, z = Z + nz * 4; let ok = true;
      const ci = Math.floor(x / C), cj = Math.floor(z / C); for (let a = -1; a < 2 && ok; a++) for (let b = -1; b < 2 && ok; b++) for (const q of oc.get(cel(ci + a, cj + b)) || []) if (Math.hypot(q[0] - x, q[1] - z) < q[2] + 4.15) { ok = false; break; }
      if (ok) for (const q of grandes) if (Math.hypot(q[0] - x, q[1] - z) < q[2] + 5) { ok = false; break; }
      if (ok) for (const e of [[-4, 0], [4, 0], [-4, 8], [4, 8], [0, 4]]) { const w = perto(X + s.u[0] * e[0] + nx * e[1], Z + s.u[1] * e[0] + nz * e[1]); if (w && w.d < 1.1) { ok = false; break; } }
      if (ok) for (const a of cheias) if (x > a.x0 - 6 && x < a.x1 + 6 && z > a.z0 - 6 && z < a.z1 + 6 && [[0, 4], [-3.6, .6], [3.6, .6], [-3.6, 8], [3.6, 8]].some(e => naArea(X + s.u[0] * e[0] + nx * e[1], Z + s.u[1] * e[0] + nz * e[1], a.p))) { ok = false; break; }
      if (!ok || acaso() < .035) continue; mete(x, z, 4.15); o.push(X, Z, Math.atan2(-nx, -nz), Math.floor(acaso() * modelos)); } }
  return new Float32Array(o);
}
