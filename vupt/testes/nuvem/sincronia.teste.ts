/** Fila e sincronização contra o Postgres de teste, com quedas de internet simuladas antes e depois de o servidor gravar. */
import { execFileSync } from 'node:child_process';
import { cofreMemoria } from '../../src/nuvem/cofre';
import { criaNuvem, type Rede } from '../../src/nuvem/sincronia';
const BD = 'vupt_teste', sql = (q: string) => execFileSync('psql', ['-qAt', '-v', 'ON_ERROR_STOP=1', '-d', BD, '-c', q], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim().split('\n').pop()!;
const lit = (v: any): string => v == null ? 'null' : typeof v === 'number' || typeof v === 'boolean' ? String(v) : "'" + (typeof v === 'object' ? JSON.stringify(v) : v).replace(/'/g, "''") + "'";
let sinal: 'ok' | 'caiu' | 'perdeu' = 'ok', sessao = true, idas = 0;
const rede = (u: string): Rede => async (fn, args) => {
  idas++; if (sinal === 'caiu') throw new TypeError('Failed to fetch'); if (!sessao) return { data: null, error: { code: 'invalid_credential', message: '' }, status: 401 };
  try { const r = sql(`begin; select set_config('teste.uid', ${lit(u)}, true); set local role authenticated; create temp table s on commit drop as select 1; select public.${fn}(${Object.entries(args).map(([k, v]) => k + ' => ' + lit(v)).join(', ')}); commit;`.replace('create temp table s on commit drop as select 1; ', '')); if (sinal === 'perdeu') throw new TypeError('Failed to fetch'); return { data: JSON.parse(r), error: null, status: 200 }; }
  catch (e: any) { if (e instanceof TypeError) throw e; return { data: null, error: { code: 'P0001', message: /ERROR:\s+(.*)/.exec(e.stderr)?.[1] }, status: 400 }; }
};
let n = 0, ruim = 0; const eh = (nome: string, veio: any, quero: any) => { n++; if (JSON.stringify(veio) !== JSON.stringify(quero)) { ruim++; console.log('✗', nome, '→', veio, 'esperado', quero); } };
const falha = async (p: Promise<any>) => { try { await p; return 'passou'; } catch (e: any) { return e.tipo; } };

sql(`insert into auth."user"(id,email) values ('dona','d@t'),('cli','c@t') on conflict do nothing; insert into public.lojas(id,nome,cat,endereco,fone,horario) values ('teste','Loja Teste','Lanches','Rua','74', '[1,2,3,4,5,6,7]'); insert into public.lojas_privado(loja,doc,pix,titular,gratis_ate,apurado) values ('teste','1','x','y',now(),now()); insert into public.membros(loja,usuario,papel,nome) values ('teste','dona','dono','Dona')`);
let quem: string | null = 'dona'; const c1 = cofreMemoria(), c2 = cofreMemoria(), A = criaNuvem({ rede: rede('dona'), cofre: c1, usuario: () => quem }), B = criaNuvem({ rede: rede('dona'), cofre: c2, usuario: () => 'dona' });
const pid = crypto.randomUUID(), est = () => +sql(`select estoque from public.produtos where id='${pid}'`), vendas = () => +sql(`select count(*) from public.vendas where loja='teste'`);
const venda = (q: number, unit = 1000) => ({ p_loja: 'teste', p_dados: { pag: 'Pix', itens: [{ pid, qtd: q, unit }] } });

sinal = 'caiu';
eh('produto novo vai para a fila', (await A.faz('salvar_produto', { p_loja: 'teste', p_dados: { id: pid, nome: "Pão d'água", preco: 1000, estoque: 10 } })).na_fila, true);
eh('venda do produto novo também', (await A.faz('vender', venda(2))).na_fila, true);
eh('pedido não entra na fila', await falha(A.faz('pedido_acao', { p_pedido: pid, p_acao: 'confirmar' })), 'rede');
await A.envia(); eh('sem internet a fila espera', (await A.pendentes()).length, 2);
eh('sair com fila pede confirmação', await falha(A.sair()), 'regra');
sinal = 'ok'; quem = 'cli'; await A.envia(); eh('outra conta no aparelho não envia a fila', vendas(), 0); quem = 'dona';
sessao = false; await A.envia(); eh('sessão vencida não perde a fila', (await A.pendentes()).length, 2); sessao = true;
await A.sincroniza(); eh('fila enviada na ordem', [(await A.pendentes()).length, vendas(), est()], [0, 1, 8]);
eh('cópia local atualizada', (await A.linhas('produtos')).find(x => x.id === pid)?.estoque, 8);

sinal = 'perdeu'; const p = await A.faz('vender', venda(1)); eh('servidor gravou, mas a resposta se perdeu', [p.na_fila, vendas(), est()], [true, 2, 7]);
sinal = 'ok'; await A.envia(); eh('reenviar não vende de novo', [vendas(), est(), (await A.pendentes()).length], [2, 7, 0]);

await A.baixa(); await B.baixa(true); sinal = 'caiu'; await A.faz('vender', venda(3)); await B.faz('vender', venda(2)); await A.faz('mudar_estoque', { p_produto: pid, p_quanto: 5 });
eh('tela desconta o que está na fila', [await A.estoque(pid), await B.estoque(pid)], [9, 5]);
sinal = 'ok'; await Promise.all([A.envia(), A.envia(), B.envia()]); eh('dois aparelhos sem internet somam certo', [est(), vendas()], [7, 4]);

await A.baixa(); await B.baixa(); const ver = (await A.linhas('produtos')).find(x => x.id === pid)!.versao, muda = (x: any) => ({ p_loja: 'teste', p_dados: { id: pid, ...x }, p_versao: ver });
sinal = 'caiu'; await A.faz('salvar_produto', muda({ preco: 1200 })); await B.faz('salvar_produto', muda({ preco: 1500 })); sinal = 'ok'; await A.envia(); await B.envia();
const [k] = await B.pendentes(); eh('segunda edição vira conflito', [k.estado, k.atual?.preco, k.args.p_dados.preco], ['conflito', 1200, 1500]);
await B.resolve(k.id, true); eh('ficar com a minha versão', [sql(`select preco from public.produtos where id='${pid}'`), (await B.pendentes()).length], ['1500', 0]);

sinal = 'caiu'; await A.faz('vender', { p_loja: 'teste', p_dados: { itens: [{ pid: crypto.randomUUID(), qtd: 1, unit: 1 }] } }); await A.faz('vender', venda(1)); sinal = 'ok'; await A.envia();
eh('uma venda recusada não trava as outras', [(await A.pendentes()).map(o => o.estado), vendas()], [['erro'], 5]);

sql(`insert into public.avisos(loja,titulo,texto,link) select 'teste','a'||g,'x','/' from generate_series(1,1203) g`); idas = 0; const D = criaNuvem({ rede: rede('dona'), cofre: cofreMemoria(), usuario: () => 'dona' }); await D.baixa(true);
eh('mais de mil linhas chegam em partes, sem faltar', [(await D.linhas('avisos')).filter(x => x.loja === 'teste').length >= 1203, idas], [true, 3]);
await A.faz('salvar_produto', { p_loja: 'teste', p_dados: { id: pid, apagado: true } }); await A.baixa(); eh('apagado some da cópia', (await A.linhas('produtos')).some(x => x.id === pid), false); eh('mas continua no servidor', sql(`select count(*) from public.produtos where id='${pid}'`), '1');
await A.sair(true); eh('sair limpa o aparelho', [(await c1.linhas('produtos')).length, (await c1.fila()).length], [0, 0]);
console.log(n - ruim + ' de ' + n + ' passaram'); process.exit(ruim ? 1 : 0);
