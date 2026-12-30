/**
 * Prova contra o Amplify de verdade (local ou `preview`), com o SDK oficial. Nunca rode em produção.
 * Precisa de duas contas de teste com e-mail confirmado (veja AMPLIFY.md). Só grava um endereço de teste e o apaga no fim.
 *   AMPLIFY_BACKEND_URL=… AMPLIFY_BACKEND_PUBLISHABLE_KEY=… TESTE_A=a@… TESTE_B=b@… TESTE_SENHA=… node testes/nuvem/preview.mjs --nao-e-producao
 */
import { createClientFromEnv } from '@aws-amplifygen3/backend-client-js';
if (!process.argv.includes('--nao-e-producao')) { console.error('Confirme com --nao-e-producao.'); process.exit(2); }
let ruim = 0; const eh = (n, ok, veio) => { console.log(ok ? 'ok ' : '✗  ', n, ok ? '' : JSON.stringify(veio)); if (!ok) ruim++; };
const entra = async email => { const b = createClientFromEnv(), r = await b.auth.signIn.email({ email, password: process.env.TESTE_SENHA }); if (r.error) throw new Error(email + ': ' + r.error.code); return b; };
const v = createClientFromEnv(), a = await entra(process.env.TESTE_A), b = await entra(process.env.TESTE_B), id = crypto.randomUUID(), puxa = async c => (await c.rpc('puxar', { p_desde: null })).data;
const x = await v.rpc('puxar', { p_desde: null }); eh('visitante recebe só o público', !x.error && !('papel' in x.data) && !x.data.linhas.pedidos, x.error);
const t = await v.from('lojas_privado').select('*'); eh('visitante não lê CPF e Pix', t.error?.code === '42501', t);
const g = c => c.rpc('gravar', { p_op: crypto.randomUUID(), p_tabela: 'enderecos', p_linha: { id, nome: 'Teste', rua: 'Rua do teste', lugar: 'sede' } });
try {
  const r = await g(a); eh('gravar com login', r.data?.ok, r); await g(a); const m = (await puxa(a)).linhas.enderecos?.filter(e => e.id === id) || []; eh('mandar 2 vezes grava 1', m.length === 1, m);
  eh('outra conta não vê', !(await puxa(b)).linhas.enderecos?.some(e => e.id === id), id); const f = await b.rpc('gravar', { p_op: crypto.randomUUID(), p_tabela: 'enderecos', p_linha: { id, rua: 'x' } }); eh('outra conta não muda', !!f.error, f);
  const p = await a.rpc('criar_pedido', { p_op: crypto.randomUUID(), p_dados: { loja: 'nao-existe' } }); eh('a frase da regra chega ao app', p.error?.code === 'P0001' && p.error.message === 'Loja não encontrada.', p.error);
  const k = await a.rpc('salvar_config', { p_op: crypto.randomUUID(), p_dados: { pct: 0 } }), k2 = await a.rpc('salvar_config', { p_dados: { pct: 0 } }); eh('conta comum não mexe em preço', !!k.error && !!k2.error, k2);
} finally { await a.rpc('gravar', { p_op: crypto.randomUUID(), p_tabela: 'enderecos', p_linha: { id, apagado_em: new Date().toISOString() } }); }
await a.auth.signOut(); const s = (await a.rpc('puxar', { p_desde: null })).data; eh('depois de sair vira visitante', !('papel' in s), s); process.exit(ruim ? 1 : 0);
