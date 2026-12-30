/**
 * Fala com o servidor e guarda o que ficou para depois.
 * Sem internet: vender no balcão, cadastrar produto e mexer no estoque vão para a fila.
 * O resto (pedido, Pix, frete, aceitar) tem prazo e outra pessoa esperando: sem internet, o app avisa e não finge que deu certo.
 */
import type { Cofre, Linha, Operacao } from './cofre';
/** O mesmo formato do SDK do Amplify: `backend.rpc(nome, argumentos)`. */
export interface Resposta { data: any; error: { code?: string; message?: string } | null; status?: number }
export type Rede = (fn: string, args: Record<string, any>) => PromiseLike<Resposta>;
const NA_FILA = new Set(['vender', 'salvar_produto', 'mudar_estoque']), CADASTRO = new Set(['enderecos', 'favoritos', 'lancamentos', 'grupos', 'perfis', 'avisos']);
/** O que pode esperar a internet voltar: só o que é da própria pessoa ou loja e não tem ninguém esperando resposta. */
export const naFila = (fn: string, args: Record<string, any>) => NA_FILA.has(fn) || (fn === 'gravar' && CADASTRO.has(args.p_tabela));
/** Estas só trocam um estado por outro. Repetir não muda nada, então não levam número de operação. */
const SEM_OP = new Set(['mudar_pix', 'trocar_plano', 'apelar', 'admin_loja', 'escolher_cobranca', 'mudar_membro', 'julgar_vitrine', 'apagar_vitrine', 'admin_acesso', 'salvar_config', 'vi_vitrine', 'denunciar_vitrine', 'convidar', 'aceitar_convite', 'relogio']);
export class ErroNuvem extends Error { constructor(msg: string, public tipo: 'regra' | 'rede' | 'entrar', public op?: string) { super(msg); } }

const CHAVE: Record<string, string[]> = { lojas_privado: ['loja'], membros: ['loja', 'usuario'], produtos_internos: ['produto'], corridas: ['pedido'], devolucoes: ['pedido'], reclamacoes: ['pedido'] };
const chave = (t: string, l: Linha) => (CHAVE[t] || ['id']).map(c => l[c]).join('|');
/** O servidor respondeu "não" (regra) ou a resposta nem chegou direito (rede)? Só o segundo caso pode ser repetido. */
function classe(r: Resposta): 'ok' | 'regra' | 'rede' | 'entrar' {
  if (!r.error) return 'ok'; const c = r.error.code || '', s = r.status || 0;
  if (s === 401 || /invalid_credential/i.test(c)) return 'entrar';
  if (!c || s >= 500 || s === 429 || /UNAVAILABLE|over_request_rate_limit|^(08|53|57|40)/.test(c)) return 'rede'; return 'regra';
}

/** Só as frases escritas nas regras chegam à pessoa. Erro interno do banco vira uma frase simples. */
const dito = (r: Resposta) => r.error?.code === 'P0001' && r.error.message || 'O servidor não aceitou esta mudança.';

export function criaNuvem(a: { rede: Rede; cofre: Cofre; usuario: () => string | null; novoId?: () => string; agora?: () => number; espera?: number }) {
  const novoId = a.novoId || (() => crypto.randomUUID()), agora = a.agora || Date.now, ouvintes = new Set<() => void>(), avisa = () => ouvintes.forEach(f => f());
  let enviando: Promise<void> | null = null, ultima = 0;
  const dono = () => { const u = a.usuario(); if (!u) throw new ErroNuvem('Entre na sua conta.', 'entrar'); return u; };
  const limite = <T,>(p: PromiseLike<T>) => { let t: any; return Promise.race([p, new Promise<never>((_, no) => { t = setTimeout(() => no(new Error('A internet está lenta.')), a.espera || 15e3); })]).finally(() => clearTimeout(t)); };
  const tenta = async (fn: string, args: Record<string, any>): Promise<Resposta> => { try { return await limite(a.rede(fn, args)); } catch (e: any) { return { data: null, error: { message: String(e?.message || e) }, status: 0 }; } };
  const minhas = async () => { const u = a.usuario(); return (await a.cofre.fila()).filter(o => o.usuario === u); };

  /** Faz uma ação. O número da operação vai junto, então repetir depois de uma queda nunca faz duas vezes. */
  async function faz(fn: string, args: Record<string, any>, op = novoId()): Promise<{ na_fila: boolean; op: string; data?: any }> {
    const u = dono(), fila = naFila(fn, args), com = (id: string) => SEM_OP.has(fn) ? args : { p_op: id, ...args };
    // já há coisa esperando: entra atrás, para o produto novo chegar antes da venda dele
    if (!fila || !(await minhas()).some(o => o.estado === 'espera')) {
      let r = await tenta(fn, com(op)), k = classe(r);
      // a resposta se perdeu: pergunta de novo com o mesmo número antes de dizer que falhou
      if (k === 'rede' && !fila) { r = await tenta(fn, com(op)); k = classe(r); }
      if (k === 'ok') { if (r.data?.ok === false) { if (r.data.conflito && fila) await guarda(fn, args, op, u, 'conflito', r.data); throw new ErroNuvem(r.data.erro || 'Não foi possível.', 'regra', op); } return { na_fila: false, op, data: r.data }; }
      if (k === 'regra') throw new ErroNuvem(dito(r), 'regra', op);
      if (k === 'entrar' && !fila) throw new ErroNuvem('Entre de novo na sua conta.', 'entrar', op);
      if (!fila) throw new ErroNuvem('Sem internet. Tente de novo quando a conexão voltar.', 'rede', op);
    }
    if (fn === 'vender') args = { ...args, p_dados: { ...args.p_dados, offline: true, em: new Date(agora()).toISOString() } };
    await guarda(fn, args, op, u, 'espera'); return { na_fila: true, op };
  }
  async function guarda(fn: string, args: Record<string, any>, id: string, usuario: string, estado: Operacao['estado'], r?: any) {
    ultima = Math.max(ultima + 1, agora()); await a.cofre.poe({ id, usuario, fn, args, criada: agora(), ordem: ultima, estado, erro: r?.erro, atual: r?.atual }); avisa();
  }

  /** Manda a fila em ordem. Para na primeira falha de rede e continua dali na próxima. */
  const envia = () => enviando ||= (async () => {
    const roda = async () => { for (;;) {
      const o = (await minhas()).find(x => x.estado === 'espera'); if (!o) return; 
      const r = await tenta(o.fn, { p_op: o.id, ...o.args }), k = classe(r); if (k === 'rede' || k === 'entrar') return;
      if (k === 'ok' && r.data?.ok !== false) {
        await a.cofre.tira(o.id);
        // a próxima edição do mesmo produto, feita aqui mesmo, parte da versão que acabou de nascer
        if (o.fn === 'salvar_produto') for (const x of await minhas()) if (x.fn === o.fn && x.args.p_dados.id === o.args.p_dados.id && x.args.p_versao != null && x.args.p_versao === o.args.p_versao) await a.cofre.poe({ ...x, args: { ...x.args, p_versao: r.data.versao } });
      }
      else await a.cofre.poe({ ...o, estado: r.data?.conflito ? 'conflito' : 'erro', erro: r.data?.erro || dito(r), atual: r.data?.atual });
      avisa();
    } };
    // duas abas abertas: só uma envia por vez
    const l = (globalThis as any).navigator?.locks; try { await (l ? l.request('vupt-fila', roda) : roda()); } finally { enviando = null; }
  })();

  /** Traz o que mudou. `inteira` refaz a cópia: use ao abrir o app, para sumir o que saiu do ar. */
  async function baixa(inteira = false) {
    const u = a.usuario() || '', trocou = (await a.cofre.meta('usuario')) !== u; let limpa = inteira || trocou, desde = limpa ? null : (await a.cofre.meta('ate')) ?? null, mais = true;
    for (let i = 0; mais && i < 200; i++) {
      const r = await tenta('puxar', { p_desde: desde }), k = classe(r); if (k !== 'ok') throw new ErroNuvem(k === 'rede' ? 'Sem internet.' : r.error!.message || '', k as any); if ((a.usuario() || '') !== u) return;
      const por: [string, string, Linha][] = [], tira: [string, string][] = [];
      for (const [t, ls] of Object.entries(r.data.linhas as Record<string, Linha[]>)) for (const l of ls) l.apagado_em ? tira.push([t, chave(t, l)]) : por.push([t, chave(t, l), l]);
      if (r.data.mais && r.data.ate === desde) throw new ErroNuvem('A sincronização não avançou.', 'rede');
      const { linhas: _l, mais: _m, ate, ...extra } = r.data;
      await a.cofre.grava({ limpa, por, tira, meta: { ate, usuario: u, extra: { ...(limpa ? {} : await a.cofre.meta('extra')), ...extra } } }); limpa = false; desde = r.data.ate; mais = r.data.mais;
    }
    avisa();
  }
  /** Primeiro manda, depois traz: assim a cópia já volta com o que este aparelho fez. */
  const sincroniza = async (inteira = false) => { await envia(); await baixa(inteira); };
  /** Estoque para mostrar na tela: o do servidor menos o que ainda está na fila. */
  async function estoque(pid: string, vid?: string): Promise<number | null> {
    const l = (await a.cofre.linhas(vid ? 'variacoes' : 'produtos')).find(x => x.id === (vid || pid)); if (!l || l.estoque === null) return null;
    return (await minhas()).filter(o => o.estado === 'espera').reduce((n, o) => o.fn === 'mudar_estoque' && o.args.p_produto === pid && (o.args.p_variacao || undefined) === vid ? n + o.args.p_quanto : o.fn === 'vender' ? n - o.args.p_dados.itens.filter((i: any) => i.pid === pid && (i.vid || undefined) === vid).reduce((s: number, i: any) => s + i.qtd, 0) : n, l.estoque);
  }
  /** Conflito: ficar com a minha versão (grava por cima da atual) ou com a que já está lá. */
  async function resolve(id: string, minha: boolean) {
    const o = (await minhas()).find(x => x.id === id); if (!o) return; await a.cofre.tira(id); avisa();
    if (minha) return faz(o.fn, o.fn === 'salvar_produto' ? { ...o.args, p_versao: o.atual?.versao ?? null } : o.args);
  }
  /** Sair apaga a cópia do aparelho. Com venda esperando envio, só sai se a pessoa confirmar que quer perder. */
  async function sair(perde = false) { const n = (await a.cofre.fila()).length; if (n && !perde) throw new ErroNuvem(n === 1 ? 'Há 1 mudança que ainda não foi enviada.' : 'Há ' + n + ' mudanças que ainda não foram enviadas.', 'regra'); await a.cofre.apagaTudo(); avisa(); }
  return { faz, envia, baixa, sincroniza, estoque, resolve, sair, descarta: async (id: string) => { await a.cofre.tira(id); avisa(); }, pendentes: minhas, linhas: (t: string) => a.cofre.linhas(t), extra: () => a.cofre.meta('extra'), ouve: (f: () => void) => { ouvintes.add(f); return () => { ouvintes.delete(f); }; } };
}
