/** Mesmo contrato de src/nuvem/sdk.ts, falando com testes/nuvem/servidor.mjs. */
import type { Sdk } from '../../src/nuvem/sdk';
export type { Sdk, Pessoa, R } from '../../src/nuvem/sdk';
const K = 'teste-sessao', cab = () => { const t = localStorage.getItem(K); return { 'content-type': 'application/json', ...(t ? { authorization: 'Bearer ' + t } : {}) } as Record<string, string>; }, manda = (u: string, b: any = {}) => fetch(u, { method: 'POST', headers: cab(), body: JSON.stringify(b) });
const auth = async (u: string, b?: any): Promise<{ erro?: string; d?: any }> => { try { const r = await manda('/auth/' + u, b), d = await r.json(); return r.ok ? { d } : { erro: d.code }; } catch { return { erro: 'rede' }; } };
export const sdk: Sdk | null = {
  rpc: async (fn, a) => { const r = await manda('/rpc/' + fn, a), d = await r.json(); return r.ok ? { data: d, error: null, status: 200 } : { data: null, error: d, status: r.status }; },
  sessao: async () => { const r = await auth('sessao'); return r.erro ? 'rede' : r.d; }, criar: async d => ({ erro: (await auth('criar', d)).erro, entrou: false }),
  entrar: async (email, senha) => { const r = await auth('entrar', { email, senha }); if (r.d?.token) localStorage.setItem(K, r.d.token); return { erro: r.erro }; }, sair: async () => { const r = await auth('sair'); if (!r.erro) localStorage.removeItem(K); return { erro: r.erro }; },
  esqueci: async e => ({ erro: (await auth('esqueci', { e })).erro }), novaSenha: async t => ({ erro: (await auth('nova', { t })).erro }), reenviar: async e => ({ erro: (await auth('reenviar', { e })).erro }),
};
