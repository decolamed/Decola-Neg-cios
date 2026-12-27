/** Gerador de QR Code (modo byte, correção M). Devolve a matriz de módulos. */
const EC = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28];
const NB = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10];
const brutos = (v: number) => { let r = (16 * v + 128) * v + 64; if (v >= 2) { const n = Math.floor(v / 7) + 2; r -= (25 * n - 10) * n - 55; if (v >= 7) r -= 36; } return r; };
const cap = (v: number) => (brutos(v) >> 3) - EC[v] * NB[v];
const mulg = (x: number, y: number) => { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11d); z ^= ((y >>> i) & 1) * x; } return z; };
export function qr(texto: string): boolean[][] {
  const d = [...new TextEncoder().encode(texto)]; let v = 1; while (v <= 16 && cap(v) * 8 < 4 + (v < 10 ? 8 : 16) + d.length * 8) v++;
  if (v > 16) throw new Error('Texto longo demais para o QR Code.');
  const bits: number[] = [], put = (x: number, n: number) => { for (let i = n - 1; i >= 0; i--) bits.push((x >>> i) & 1); };
  put(4, 4); put(d.length, v < 10 ? 8 : 16); d.forEach(b => put(b, 8)); const C = cap(v) * 8; put(0, Math.min(4, C - bits.length)); put(0, (8 - bits.length % 8) % 8); for (let p = 0xec; bits.length < C; p ^= 0xec ^ 0x11) put(p, 8);
  const cw: number[] = []; for (let i = 0; i < bits.length; i += 8) cw.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  const nb = NB[v], ec = EC[v], tot = brutos(v) >> 3, curtos = nb - tot % nb, tam = Math.floor(tot / nb);
  const div: number[] = Array(ec).fill(0); div[ec - 1] = 1; let raiz = 1; for (let i = 0; i < ec; i++) { for (let j = 0; j < ec; j++) { div[j] = mulg(div[j], raiz); if (j + 1 < ec) div[j] ^= div[j + 1]; } raiz = mulg(raiz, 2); }
  const bl: number[][] = []; for (let i = 0, k = 0; i < nb; i++) { const dat = cw.slice(k, k + tam - ec + (i < curtos ? 0 : 1)); k += dat.length; const r = Array(ec).fill(0); for (const b of dat) { const f = b ^ r.shift(); r.push(0); div.forEach((c, x) => r[x] ^= mulg(c, f)); } if (i < curtos) dat.push(-1); bl.push(dat.concat(r)); }
  const fim: number[] = []; for (let i = 0; i < bl[0].length; i++) bl.forEach(b => { if (b[i] >= 0) fim.push(b[i]); });
  const n = v * 4 + 17, M: boolean[][] = Array.from({ length: n }, () => Array(n).fill(false)), F: boolean[][] = Array.from({ length: n }, () => Array(n).fill(false));
  const set = (x: number, y: number, b: boolean) => { M[y][x] = b; F[y][x] = true; };
  for (let i = 0; i < n; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  const olho = (x: number, y: number) => { for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) { const q = Math.max(Math.abs(a), Math.abs(b)), X = x + b, Y = y + a; if (X >= 0 && X < n && Y >= 0 && Y < n) set(X, Y, q !== 2 && q !== 4); } }; olho(3, 3); olho(n - 4, 3); olho(3, n - 4);
  if (v > 1) { const k = Math.floor(v / 7) + 2, st = Math.floor((v * 8 + k * 3 + 5) / (k * 4 - 4)) * 2, ps = [6]; for (let p = n - 7; ps.length < k; p -= st) ps.splice(1, 0, p); ps.forEach((a, i) => ps.forEach((b, j) => { if ((i === 0 && j === 0) || (i === 0 && j === k - 1) || (i === k - 1 && j === 0)) return; for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) set(a + x, b + y, Math.max(Math.abs(x), Math.abs(y)) !== 1); })); }
  const fmt = (m: number) => { let r = m; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537); const b = ((m << 10) | r) ^ 0x5412, g = (i: number) => ((b >>> i) & 1) !== 0; for (let i = 0; i <= 5; i++) set(8, i, g(i)); set(8, 7, g(6)); set(8, 8, g(7)); set(7, 8, g(8)); for (let i = 9; i < 15; i++) set(14 - i, 8, g(i)); for (let i = 0; i < 8; i++) set(n - 1 - i, 8, g(i)); for (let i = 8; i < 15; i++) set(8, n - 15 + i, g(i)); set(8, n - 8, true); };
  fmt(0); if (v >= 7) { let r = v; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25); const b = (v << 12) | r; for (let i = 0; i < 18; i++) { const o = ((b >>> i) & 1) !== 0, a = n - 11 + i % 3, c = Math.floor(i / 3); set(a, c, o); set(c, a, o); } }
  let k = 0; for (let r = n - 1; r >= 1; r -= 2) { if (r === 6) r = 5; for (let y = 0; y < n; y++) for (let j = 0; j < 2; j++) { const x = r - j, cima = ((r + 1) & 2) === 0, Y = cima ? n - 1 - y : y; if (!F[Y][x] && k < fim.length * 8) { M[Y][x] = ((fim[k >>> 3] >>> (7 - (k & 7))) & 1) !== 0; k++; } } }
  const ms = [(x, y) => (x + y) % 2, (_x, y) => y % 2, (x) => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2, (x, y) => x * y % 2 + x * y % 3, (x, y) => (x * y % 2 + x * y % 3) % 2, (x, y) => ((x + y) % 2 + x * y % 3) % 2] as ((x: number, y: number) => number)[];
  const ap = (m: number) => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!F[y][x] && ms[m](x, y) === 0) M[y][x] = !M[y][x]; };
  const nota = () => { let p = 0, esc = 0; for (let y = 0; y < n; y++) { for (const h of [0, 1]) { let run = 0, c: any = null; for (let x = 0; x < n; x++) { const b = h ? M[y][x] : M[x][y]; if (b === c) { run++; if (run === 5) p += 3; else if (run > 5) p++; } else { c = b; run = 1; } } } for (let x = 0; x < n; x++) { if (M[y][x]) esc++; if (x < n - 1 && y < n - 1 && M[y][x] === M[y][x + 1] && M[y][x] === M[y + 1][x] && M[y][x] === M[y + 1][x + 1]) p += 3; } } return p + Math.floor(Math.abs(esc * 20 - n * n * 10) / (n * n)) * 10; };
  let mel = 0, min = 1e9; for (let m = 0; m < 8; m++) { ap(m); fmt(m); const q = nota(); if (q < min) { min = q; mel = m; } ap(m); } ap(mel); fmt(mel); return M;
}
