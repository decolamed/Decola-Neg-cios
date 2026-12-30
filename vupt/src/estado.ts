/** Guarda o estado no aparelho e avisa as telas. Outra aba aberta recebe na hora. */
import { useSyncExternalStore, useEffect, useState } from 'react';
import { type Estado, type Membro, type Loja, type Op, relogio, Erro, pode, DIA, MIN } from './nucleo';
import { exemplo, PONTOS } from './exemplo';
import { sdk, type Pessoa } from './nuvem/sdk';
import { criaNuvem, naFila, ErroNuvem } from './nuvem/sincronia';
import { cofreAparelho, cofreMemoria, type Cofre, type Operacao } from './nuvem/cofre';
import { monta, acoes, separaFotos, type Linhas, type Fotos } from './nuvem/ponte';
/** Ligado ao servidor? Só na montagem do Amplify. Sem ele, tudo abaixo funciona como sempre: dados no aparelho. */
export const NUVEM = !!sdk;
const CH = 'vupt-demo-4';
let mem: Estado; const ouvintes = new Set<() => void>();
const ler = (): Estado | null => { if (NUVEM) return null; try { const t = localStorage.getItem(CH); return t ? JSON.parse(t) : null; } catch { return null; } };
const gravar = () => { if (NUVEM) { try { localStorage.setItem('vupt-sacola', JSON.stringify(mem.carrinho)); } catch { /* sem armazenamento */ } return; } try { localStorage.setItem(CH, JSON.stringify(mem)); } catch { recado('Este aparelho está sem espaço. As últimas mudanças somem ao fechar.', true); } };
mem = NUVEM ? monta({}, {}, [], null, { carrinho: null }) : ler() || exemplo(Date.now());
// quem já testava antes do mapa real ganha o ponto das lojas de exemplo
mem.lojas.forEach(l => { if (l.geo === undefined && PONTOS[l.id]) l.geo = PONTOS[l.id]; });
if (!NUVEM)
// cada aba lembra o próprio perfil, para testar cliente e loja lado a lado
try { const e = sessionStorage.getItem('vupt-eu'); if (e !== null) mem.eu = e || null; } catch { /* sem armazenamento */ }
const lembraEu = () => { if (NUVEM) return; try { sessionStorage.setItem('vupt-eu', mem.eu || ''); } catch { /* sem armazenamento */ } };
if (!NUVEM) gravar();
// com servidor, a situação da rede também muda a tela: uma cópia rasa avisa o React
const solta = () => { if (NUVEM) mem = { ...mem }; ouvintes.forEach(f => f()); };
try { addEventListener('storage', e => { if (e.key === CH) { const n = ler(); if (n) { const eu = mem.eu, c = mem.carrinho; mem = { ...n, eu, carrinho: c }; solta(); } } }); } catch { /* sem armazenamento */ }
export const agora = () => Date.now() + mem.desvio;
export const estado = () => mem;
/** Executa uma regra. Se ela recusar, nada muda e a pessoa vê o motivo. */
export async function faz<T>(f: (s: Estado, t: number) => T, ok?: string): Promise<T | undefined> {
  if (NUVEM) return fazNuvem(f, ok);
  const c = structuredClone(mem); try { const r = f(c, agora()); mem = c; lembraEu(); gravar(); solta(); if (ok) recado(ok); return r; } catch (e) { if (e instanceof Erro) { recado(e.message, true); return undefined; } throw e; }
}
export const useEstado = () => useSyncExternalStore(f => { ouvintes.add(f); return () => ouvintes.delete(f); }, () => mem);
export const reinicia = () => { mem = exemplo(Date.now()); lembraEu(); gravar(); solta(); };
export function useAgora(ms = 1000) { const [, s] = useState(0); useEffect(() => { const i = setInterval(() => s(x => x + 1), ms); return () => clearInterval(i); }, [ms]); return agora(); }
if (!NUVEM) setInterval(() => { const c = structuredClone(mem); if (relogio(c, agora())) { mem = c; gravar(); solta(); } }, 1000);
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

/* ---------- ligado ao servidor ---------- */
const TABELAS = ['perfis', 'lojas', 'lojas_privado', 'membros', 'grupos', 'produtos', 'variacoes', 'produtos_internos', 'enderecos', 'cupons', 'pedidos', 'corridas', 'devolucoes', 'reclamacoes', 'ocorrencias', 'vendas', 'lancamentos', 'vitrines', 'faturas', 'entregadores', 'avisos'];
let cofre: Cofre, quem: Pessoa | null = null, pronto = !NUVEM, ocupado = false, fila: Operacao[] = [], semRede = false;
const nuvem = sdk && criaNuvem({ rede: (fn, a) => sdk!.rpc(fn, a), cofre: new Proxy({} as Cofre, { get: (_, k) => (cofre as any)[k] }), usuario: () => quem?.id || null });
/** Refaz a tela com o que o servidor disse, mais o que ainda está na fila. */
async function refaz() {
  if (base) return; // há mudança ainda não enviada na tela: ela vai primeiro
  const l: Linhas = {}; await Promise.all(TABELAS.map(async t => { l[t] = await cofre.linhas(t); })); const x = (await cofre.meta('extra')) || {}, fs = Object.fromEntries((await cofre.linhas('_fotos')).map(f => [f.k, f.v])) as Fotos;
  fila = await nuvem!.pendentes(); if (base) return; mem = monta(l, { ...x, vindo: await cofre.meta('vindo') }, fila, quem, { carrinho: mem.carrinho }, fs); solta();
}
async function traz(inteira = false) { try { await nuvem!.sincroniza(inteira); await cofre.grava({ meta: { vindo: Date.now() } }); semRede = false; } catch (e) { if (!(e instanceof ErroNuvem)) throw e; if (e.tipo === 'entrar' && quem) { const s = await sdk!.sessao(); if (s === null) { quem = null; await nuvem!.baixa(true).catch(() => {}); recado('Entre de novo na sua conta.', true); } } semRede = e.tipo === 'rede'; } await refaz(); }
// uma coisa por vez, na ordem em que a pessoa fez
let corrente: Promise<any> = Promise.resolve(), fazendo = '', base: Estado | null = null, tf: any;
const naVez = <T,>(f: () => Promise<T>): Promise<T> => { const p = corrente.then(f, f); corrente = p.catch(() => {}); return p; };
/** Manda as ações. Devolve se deu certo; se não deu, a tela volta ao que o servidor tem e a pessoa vê o motivo. */
async function manda(ops: Op[], ok?: string): Promise<boolean> {
  let foto = false, guardou = false;
  try {
    for (const o of ops) { const fs = separaFotos(o); if (o.fn === 'publicar_vitrine' && o.args.p_dados.foto?.startsWith('data:')) throw new ErroNuvem('As fotos da vitrine ainda não estão ligadas. Publique com texto ou com um produto.', 'regra');
      const por: any[] = [], tira: any[] = []; for (const [k, v] of Object.entries(fs)) if (v) { por.push(['_fotos', k, { k, v }]); foto = true; } else tira.push(['_fotos', k]); if (por.length || tira.length) await cofre.grava({ por, tira });
      if ((await nuvem!.faz(o.fn, o.args)).na_fila) guardou = true; }
    if (guardou) { semRede = true; await refaz(); } else await traz();
    if (guardou) recado('Guardado no aparelho. Vai sozinho quando a internet voltar.'); else if (foto) recado((ok || 'Salvo') + '. A foto fica só neste aparelho por enquanto.'); else if (ok) recado(ok); return true;
  } catch (e) { if (!(e instanceof ErroNuvem)) throw e; if (e.tipo === 'rede') { semRede = true; await refaz(); } else await traz(); recado(e.message, true); return false; }
}
/** Junta o que foi mudado em sequência (cada letra digitada, cada chave ligada) e manda uma vez só. */
async function descarrega() { clearTimeout(tf); if (!base) return; const de = base, c = { ...structuredClone(mem), ops: [] } as Estado, ops = acoes(de, c); delete c.ops; mem = c; base = null; if (ops.length) await manda(ops); }
async function fazNuvem<T>(f: (s: Estado, t: number) => T, ok?: string): Promise<T | undefined> {
  const roda = (): { c: Estado; r: T; ops: Op[]; notas: boolean } | null => { const c = { ...structuredClone(mem), ops: [] } as Estado; try { const r = f(c, agora()), notas = c.ops!.length > 0, ops = acoes(mem, c); delete c.ops; return { c, r, ops, notas }; } catch (e) { if (e instanceof Erro) { recado(e.message, true); return null; } throw e; } };
  const x = roda(); if (!x) return undefined;
  if (!x.ops.length) { mem = x.c; gravar(); solta(); if (ok) recado(ok); return x.r; }
  if (x.ops.every(o => o.fn === 'vi_vitrine')) { mem = x.c; solta(); x.ops.forEach(o => nuvem!.faz(o.fn, o.args).catch(() => {})); return x.r; }
  // cadastro próprio: aparece na hora e vai logo depois, ou quando a internet voltar
  if (!x.notas && x.ops.every(o => naFila(o.fn, o.args))) { base ??= mem; mem = x.c; solta(); clearTimeout(tf); tf = setTimeout(() => naVez(descarrega), 600); if (ok) recado(ok); return x.r; }
  // o resto tem outra pessoa do outro lado: só aparece depois que o servidor confirmar. Toque repetido no mesmo botão não conta
  const k = f.toString(); if (fazendo === k) return undefined; fazendo = k; ocupado = true; solta();
  return naVez(async () => { try { await descarrega(); const y = roda(); if (!y) return undefined; if (!await manda(y.ops, ok)) return undefined; mem = { ...mem, carrinho: y.c.carrinho }; gravar(); return y.r; } finally { if (fazendo === k) { fazendo = ''; ocupado = false; } solta(); } });
}
/** Chamadas que devolvem algo que a tela precisa mostrar, como o link de um convite. */
export async function pergunta(fn: string, args: Record<string, any>): Promise<any> { try { return await naVez(async () => { const r = await nuvem!.faz(fn, args); await traz(); return r.data ?? true; }); } catch (e) { if (e instanceof ErroNuvem) { recado(e.message, true); return undefined; } throw e; } }
export const situacaoNuvem = () => ({ pronto, ocupado, semRede, fila, quem });
export const resolvePendente = async (id: string, minha: boolean) => { try { await nuvem!.resolve(id, minha); } catch (e) { if (e instanceof ErroNuvem) recado(e.message, true); else throw e; } await traz(); };
export const descartaPendente = async (id: string) => { await nuvem!.descarta(id); await refaz(); };
export const sincronizaJa = () => traz();
const dita = (e: string) => ({ rede: 'Sem conexão com o servidor. Tente de novo.', INVALID_EMAIL_OR_PASSWORD: 'E-mail ou senha errados.', EMAIL_NOT_VERIFIED: 'Confirme seu e-mail primeiro. O link está na sua caixa de entrada.', PASSWORD_TOO_SHORT: 'A senha precisa de pelo menos 8 letras ou números.', USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: 'Este e-mail já tem conta. Entre com ele.', INVALID_TOKEN: 'Este link venceu. Peça outro.', over_request_rate_limit: 'Muitas tentativas. Espere um minuto.' } as Record<string, string>)[e] || 'Não deu certo agora. Tente de novo.';
const diz = (r: { erro?: string }) => { if (r.erro) recado(dita(r.erro), true); return !r.erro; };
const FONE = 'vupt-fone';
/** Descobre quem está usando. Sem internet, continua com a última pessoa deste aparelho. */
async function reconhece() {
  const s = await sdk!.sessao(), antes = await cofre.meta('pessoa'); quem = s === 'rede' ? antes || null : s; if (s !== 'rede') await cofre.grava({ meta: { pessoa: quem } }); await refaz(); await traz(true);
  if (quem && s !== 'rede' && !semRede && !(await cofre.linhas('perfis')).some(p => p.id === quem!.id)) { let fone = ''; try { fone = localStorage.getItem(FONE) || ''; localStorage.removeItem(FONE); } catch { /* sem armazenamento */ } await nuvem!.faz('gravar', { p_tabela: 'perfis', p_linha: { nome: (quem.nome || quem.email.split('@')[0] || 'Você').slice(0, 80), fone } }).catch(() => {}); await traz(); }
}
export const conta = {
  entrar: async (email: string, senha: string) => { if (!diz(await sdk!.entrar(email.trim().toLowerCase(), senha))) return false; await reconhece(); return true; },
  criar: async (d: { nome: string; email: string; senha: string; fone: string }): Promise<'entrou' | 'confirme' | false> => { try { localStorage.setItem(FONE, d.fone); } catch { /* sem armazenamento */ } const r = await sdk!.criar({ nome: d.nome.trim(), email: d.email.trim().toLowerCase(), senha: d.senha }); if (!diz(r)) return false; if (!r.entrou) return 'confirme'; await reconhece(); return 'entrou'; },
  esqueci: async (email: string) => diz(await sdk!.esqueci(email.trim().toLowerCase())), novaSenha: async (t: string, s: string) => diz(await sdk!.novaSenha(t, s)), reenviar: async (email: string) => diz(await sdk!.reenviar(email.trim().toLowerCase())),
};
/** Sair. Com mudança por enviar, avisa antes: sair apaga a cópia deste aparelho. Devolve se saiu. */
export async function sair(): Promise<boolean> {
  if (!NUVEM) { await faz(x => { x.eu = null; }); return true; }
  await naVez(descarrega); await nuvem!.envia(); const n = (await nuvem!.pendentes()).length; if (n && !confirm((n === 1 ? 'Há 1 mudança que ainda não foi enviada.' : 'Há ' + n + ' mudanças que ainda não foram enviadas.') + ' Se você sair, ela se perde. Sair mesmo assim?')) return false;
  if (!diz(await sdk!.sair())) return false; quem = null; await nuvem!.sair(true); mem = { ...mem, carrinho: null }; gravar(); await traz(true); return true;
}
/** Abre o cofre, mostra a cópia do aparelho e só depois fala com o servidor. */
export async function ligaNuvem() {
  if (!NUVEM) return; try { cofre = await cofreAparelho(); } catch { cofre = cofreMemoria(); } try { mem.carrinho = JSON.parse(localStorage.getItem('vupt-sacola') || 'null'); } catch { /* sem armazenamento */ }
  nuvem!.ouve(() => { nuvem!.pendentes().then(f => { fila = f; solta(); }); });
  quem = (await cofre.meta('pessoa')) || null; await refaz(); if (mem.lojas.length) { pronto = true; solta(); }
  await reconhece(); pronto = true; solta();
  // ritmo: 15 s com pedido andando ou loja aberta, 60 s no resto, nada com a tela escondida. É o que mais gasta no plano
  let t: any; const vivo = () => { const l = minhaLoja(mem), m = eu(mem); return !!m && (l?.aberta || m.papel === 'coordenador' || m.papel === 'entregador' || mem.pedidos.some(p => p.uid === m.id && ['aguardando_pix', 'aguardando_loja', 'preparo', 'pronto', 'caminho'].includes(p.status))); };
  const volta = async () => { clearTimeout(t); if (document.visibilityState === 'visible') { if (quem && mem.pedidos.some(p => ['aguardando_pix', 'aguardando_loja'].includes(p.status) && p.prazo < agora() + 5 * MIN)) await nuvem!.faz('relogio', {}).catch(() => {}); if (!base) await naVez(() => traz()); } clearTimeout(t); t = setTimeout(volta, vivo() ? 15e3 : 60e3); };
  t = setTimeout(volta, 15e3); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') volta(); else naVez(descarrega); }); addEventListener('online', () => { volta(); }); addEventListener('offline', () => { semRede = true; solta(); });
}
