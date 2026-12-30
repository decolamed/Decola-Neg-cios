/**
 * Traduz: linhas do banco viram o estado que as telas já conhecem, e a diferença entre dois estados vira ação para o servidor.
 * Não fala com a rede nem com a tela.
 */
import type { Estado, Loja, Produto, Pedido, Membro, Vitrine, Op } from '../nucleo';
import { REGRAS } from '../nucleo';
import type { Linha, Operacao } from './cofre';
export type Linhas = Record<string, Linha[]>;
/** Fotos que ainda moram só neste aparelho: "produtos|id|campo" → imagem. */
export type Fotos = Record<string, string>;
const ms = (x: any): number => x ? new Date(x).getTime() : 0, un = <T,>(x: T | null | undefined): T | undefined => x ?? undefined, iso = (t: number) => new Date(t).toISOString();
const uuid = (x?: string) => !!x && /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(x);

/** Põe por cima das linhas o que ainda está na fila, para a pessoa ver o que fez sem internet. */
export function comFila(l: Linhas, fila: Operacao[]): Linhas {
  const r: Linhas = Object.fromEntries(Object.entries(l).map(([k, v]) => [k, v.map(x => ({ ...x }))])), t = (n: string) => r[n] ||= [], acha = (n: string, id: string) => t(n).find(x => x.id === id);
  for (const o of fila) { if (o.estado !== 'espera') continue; const a = o.args, d = a.p_dados;
    if (o.fn === 'vender') { const its = d.itens.map((i: any) => { const p = acha('produtos', i.pid); return { ...i, nome: p?.nome || '', arte: p?.arte || '', foto: p?.foto, tom: p?.tom, vnome: acha('variacoes', i.vid)?.nome, adic: i.adic || [] }; }), b = its.reduce((s: number, i: any) => s + i.unit * i.qtd, 0);
      t('vendas').push({ id: d.id, num: 0, loja: a.p_loja, itens: its, bruto: b, desconto: d.desconto || 0, total: b - (d.desconto || 0), pag: d.pag, por: o.usuario, por_nome: t('membros').find(m => m.loja === a.p_loja && m.usuario === o.usuario)?.nome || '', cliente: d.cliente, em: d.em || iso(o.criada) });
      for (const i of d.itens) { const p = i.vid ? acha('variacoes', i.vid) : acha('produtos', i.pid); if (p && p.estoque !== null) p.estoque -= i.qtd; } }
    else if (o.fn === 'mudar_estoque') { const p = a.p_variacao ? acha('variacoes', a.p_variacao) : acha('produtos', a.p_produto); if (p) p.estoque = (p.estoque || 0) + a.p_quanto; }
    else if (o.fn === 'salvar_produto') { const { minimo, codigo, variacoes, apagado, controla, estoque, ...resto } = d; let p = acha('produtos', d.id); if (apagado) { r.produtos = t('produtos').filter(x => x.id !== d.id); continue; }
      if (!p) t('produtos').push(p = { loja: a.p_loja, descricao: '', cat: '', arte: '', moto: true, ativo: true, estoque: estoque ?? null, grupos: [], campos: {}, versao: undefined }); Object.assign(p, resto); if (controla === false) p.estoque = null;
      let q = t('produtos_internos').find(x => x.produto === d.id); if (!q) t('produtos_internos').push(q = { produto: d.id, loja: a.p_loja, minimo: 0 }); if (minimo !== undefined) q.minimo = minimo; if (codigo !== undefined) q.codigo = codigo;
      if (variacoes) r.variacoes = [...t('variacoes').filter(v => v.produto !== d.id), ...variacoes.map((v: any) => ({ ...v, produto: d.id, loja: a.p_loja, estoque: acha('variacoes', v.id)?.estoque ?? v.estoque }))]; }
    else if (o.fn === 'gravar') { const n = a.p_tabela, x = a.p_linha; if (n === 'avisos') t(n).forEach(y => { if (x.ids.includes(y.id)) y.lido = true; }); else if (n === 'perfis') { const y = acha(n, o.usuario); if (y) Object.assign(y, x); else t(n).push({ id: o.usuario, fone: '', ...x }); } else if (n !== 'favoritos') { const y = acha(n, x.id); if (x.apagado_em) r[n] = t(n).filter(z => z.id !== x.id); else if (y) Object.assign(y, x); else t(n).push({ usuario: o.usuario, ...x }); } }
  } return r;
}

/** Linhas do banco → estado das telas. */
export function monta(l0: Linhas, x: Linha, fila: Operacao[], eu: { id: string; nome: string; email: string } | null, local: Pick<Estado, 'carrinho'>, fotos: Fotos = {}): Estado {
  const l = comFila(l0, fila), t = (n: string) => l[n] || [], c = x.config || {}, F = (n: string, id: string, k: string, v: any) => un(v) || fotos[n + '|' + id + '|' + k];
  const priv = new Map(t('lojas_privado').map(p => [p.loja, p])), int = new Map(t('produtos_internos').map(p => [p.produto, p])), donos = new Map(t('membros').filter(m => m.papel === 'dono').map(m => [m.loja, m.nome]));
  const lojas: Loja[] = t('lojas').map(q => { const p = priv.get(q.id) || {}, px = x.pix?.[q.id] || []; const pg = { ...q.pagina }; for (const k of ['fotoSobre', 'banner2']) { const f = F('lojas', q.id, 'pagina.' + k, pg[k]); if (f) pg[k] = f; }
    return { id: q.id, nome: q.nome, cat: q.cat, arte: q.arte, c1: q.c1, c2: q.c2, dono: donos.get(q.id) || p.titular || '', status: q.status, aberta: q.aberta, fechadaAte: ms(q.fechada_ate), bloqueada: q.bloqueada, ignorados: (p.ignorados || []).map(ms), motivoBloqueio: un(p.motivo_bloqueio), apelo: un(p.apelo), logo: F('lojas', q.id, 'logo', q.logo), capaFoto: F('lojas', q.id, 'capa', q.capa), endereco: q.endereco, fone: q.fone, sobre: q.sobre,
      pix: p.pix || px[0] || (priv.has(q.id) ? '' : 'privada'), titular: p.titular || px[1] || '', doc: p.doc || '', horario: q.horario, entrega: { vupt: q.entrega_vupt, propria: q.entrega_propria, retirada: q.retirada, preco: q.entrega_preco, minimo: q.minimo, previsao: q.previsao }, link: pg, geo: un(q.geo), m3: q.predio, desde: ms(q.desde), gratisAte: ms(p.gratis_ate), plano: p.plano || 'fixo', planoNovo: un(p.plano_novo), cobranca: { forma: p.cobranca_forma || '' }, apurado: ms(p.apurado) || Date.now(), credito: p.credito || 0,
      grupos: t('grupos').filter(g => g.loja === q.id).sort((a, b) => a.nome.localeCompare(b.nome)).map(g => ({ id: g.id, nome: g.nome, min: g.min, max: g.max, opcoes: g.opcoes })), montagem: un(q.montagem), pausaPor: un(p.pausa_por) } as Loja; });
  const vs = new Map<string, any[]>(); for (const v of t('variacoes')) (vs.get(v.produto) || vs.set(v.produto, []).get(v.produto)!).push({ id: v.id, nome: v.nome, estoque: v.estoque });
  const produtos: Produto[] = t('produtos').map(p => ({ id: p.id, loja: p.loja, nome: p.nome, desc: p.descricao, preco: p.preco, de: un(p.de), cat: p.cat, arte: p.arte, foto: F('produtos', p.id, 'foto', p.foto), estoque: p.estoque, minimo: int.get(p.id)?.minimo ?? 0, codigo: un(int.get(p.id)?.codigo), ativo: p.ativo, variacoes: vs.get(p.id) || [], grupos: p.grupos, tom: un(p.tom), moto: p.moto, campos: p.campos, versao: p.versao }));
  const cor = new Map(t('corridas').map(k => [k.pedido, k])), dev = new Map(t('devolucoes').map(d => [d.pedido, d])), rec = new Map(t('reclamacoes').map(r => [r.pedido, r]));
  const corr = (k: Linha) => ({ st: k.st, em: ms(k.em), recusas: k.recusas, naoCaiu: k.nao_caiu || undefined, coord: k.coord || undefined, enviada: ms(k.enviada) || undefined });
  const pedidos: Pedido[] = t('pedidos').map(p => { const k = cor.get(p.id), d = dev.get(p.id), r = rec.get(p.id), tt: any = {}; for (const [a, b] of Object.entries(p.t)) if (!a.startsWith('erro')) tt[a] = ms(b);
    return { id: p.id, num: p.num, loja: p.loja, uid: p.cliente || '', nome: p.nome, fone: p.fone, itens: p.itens.map((i: any) => ({ ...i, vid: un(i.vid), vnome: un(i.vnome), foto: un(i.foto), obs: un(i.obs) })), produtos: p.produtos, desconto: p.desconto, cupom: un(p.cupom), frete: p.frete, total: p.total, modo: p.modo, endereco: un(p.endereco), ref: un(p.ref), lugar: un(p.lugar), geo: un(p.geo), cobrou: p.cobrou, status: p.status, t: tt, prazo: ms(p.prazo), codigo: x.codigos?.[p.id] || '', naoAchou: ms(p.nao_achou) || undefined, lembrou: p.lembrou, insistiu: p.insistiu,
      corrida: k && corr(k), entregador: un(k?.entregador), devolucao: d && { valor: d.valor, motivo: d.motivo, quem: d.quem, em: ms(d.em), status: d.status, feitaEm: ms(d.feita_em) || undefined, naoCaiu: d.nao_caiu || undefined }, reclamacao: r && { motivo: r.motivo, texto: r.texto, valor: r.valor, em: ms(r.em), status: r.status, resposta: un(r.resposta), decisao: un(r.decisao), devolvido: un(r.devolvido), responsavel: un(r.responsavel) }, fatura: un(p.fatura), motivo: un(p.motivo), nota: un(p.nota), comentario: un(p.comentario), respostaLoja: un(p.resposta_loja), peloLink: p.pelo_link, pix: { chave: p.pix_chave, titular: p.pix_titular } } as Pedido; });
  const tem = new Set(pedidos.map(p => p.id)), lj = new Set(pedidos.map(p => p.loja)), meuPapel = x.papel;
  // corrida que o entregador ainda pode aceitar, ou que já encerrou: só loja, região e frete
  for (const k of cor.values()) if (!tem.has(k.pedido)) pedidos.push({ id: k.pedido, num: 0, loja: k.loja, uid: '', nome: '', fone: '', itens: [], produtos: 0, desconto: 0, frete: k.frete, total: 0, modo: 'vupt', endereco: k.destino, status: k.st === 'pedida' ? 'preparo' : 'concluido', t: { concluido: ms(k.atualizado_em) }, prazo: 0, codigo: '', corrida: corr(k), entregador: un(k.entregador) } as Pedido);
  // avaliações públicas das lojas em que a pessoa não vê os pedidos
  const minhas = new Set(t('membros').filter(m => m.usuario === eu?.id).map(m => m.loja)); if (!['admin', 'atendimento'].includes(meuPapel)) (x.avaliacoes || []).forEach((a: Linha, i: number) => { if (!minhas.has(a.loja)) pedidos.push({ id: 'av' + i, num: 0, loja: a.loja, uid: '', nome: a.nome, fone: '', itens: [], produtos: 0, desconto: 0, frete: 0, total: 0, modo: 'retirada', status: 'concluido', t: { concluido: ms(a.concluido_em) }, prazo: 0, codigo: '', nota: a.nota, comentario: un(a.comentario), respostaLoja: un(a.resposta_loja) } as Pedido); });
  pedidos.sort((a, b) => (b.t.aguardando_pix || b.t.concluido || 0) - (a.t.aguardando_pix || a.t.concluido || 0));
  const entregadores = t('entregadores').map(e => ({ id: e.id, nome: e.nome, placa: e.placa, fone: e.fone, pix: e.pix, situacao: e.situacao })); for (const k of cor.values()) if (k.entregador && !entregadores.some(e => e.id === k.entregador)) entregadores.push({ id: k.entregador, nome: k.entregador_nome || 'Entregador', placa: '', fone: k.entregador_fone || '', pix: k.pix_chave || '', situacao: 'livre' });
  const pessoas: Membro[] = []; const meuEnt = t('entregadores').find(e => e.usuario === eu?.id);
  if (eu) { const pf = t('perfis').find(p => p.id === eu.id), m = t('membros').find(q => q.usuario === eu.id && q.ativo) || t('membros').find(q => q.usuario === eu.id);
    pessoas.push({ id: eu.id, loja: m?.loja, nome: pf?.nome || eu.nome || 'Você', fone: pf?.fone || '', email: eu.email, papel: meuPapel || m?.papel || (meuEnt?.ativo ? 'entregador' : 'cliente'), pode: m?.pode || [], ativo: meuPapel ? true : m ? m.ativo : true, ent: meuEnt?.id }); }
  for (const m of t('membros')) if (m.usuario !== eu?.id) pessoas.push({ id: m.usuario, loja: m.loja, nome: m.nome, fone: m.fone, email: '', papel: m.papel, pode: m.pode, ativo: m.ativo });
  for (const e of x.admin?.equipe || []) if (!pessoas.some(p => p.id === e.usuario)) pessoas.push({ id: e.usuario, nome: e.nome, fone: '', email: '', papel: e.papel, pode: [], ativo: e.ativo });
  const den = new Map<string, string>((x.admin?.denuncias || []).map((d: Linha) => [d.vitrine, d.motivo])), fav = new Set<string>(x.favoritos || []); for (const o of fila) if (o.fn === 'gravar' && o.args.p_tabela === 'favoritos') o.args.p_linha.sim ? fav.add(o.args.p_linha.loja) : fav.delete(o.args.p_linha.loja);
  void lj;
  return { v: 2, desvio: x.agora && x.vindo ? ms(x.agora) - x.vindo : 0, seq: 0, eu: eu?.id || null,
    config: { mensalidade: c.mensalidade ?? REGRAS.mensalidade, pct: +(c.pct ?? REGRAS.pct), mesesGratis: c.meses_gratis ?? REGRAS.mesesGratis, venceDia: c.vence_dia ?? REGRAS.venceDia, tolerancia: c.tolerancia ?? REGRAS.tolerancia, aceitarMin: c.aceitar_min ?? REGRAS.aceitarMin, pixMin: c.pix_min ?? REGRAS.pixMin, ignoradosDias: c.ignorados_dias ?? REGRAS.ignoradosDias, faixa: c.faixa || '' },
    lugares: (x.lugares || []).slice().sort((a: any, b: any) => +(b.id === 'sede') - +(a.id === 'sede')), categorias: x.categorias || [], lojas, produtos, pessoas, entregadores, pedidos,
    enderecos: t('enderecos').map(e => ({ id: e.id, uid: e.usuario, nome: e.nome, rua: e.rua, ref: e.ref || '', lugar: e.lugar, geo: un(e.geo) })),
    vendas: t('vendas').map(v => ({ id: v.id, num: v.num, loja: v.loja, itens: v.itens.map((i: any) => ({ ...i, vid: un(i.vid), vnome: un(i.vnome), foto: un(i.foto) })), bruto: v.bruto, desconto: v.desconto, total: v.total, pag: v.pag, por: v.por_nome, cliente: un(v.cliente), em: ms(v.em), conferir: un(v.conferir), cancel: v.cancel_status ? { motivo: v.cancel_motivo, por: v.cancel_por, status: v.cancel_status } : undefined })).sort((a, b) => b.em - a.em),
    faturas: t('faturas').map(f => ({ id: f.id, loja: f.loja, plano: f.plano, de: ms(f.de), ate: ms(f.ate), base: f.base, pct: +f.pct, credito: f.credito, valor: f.valor, vence: ms(f.vence), status: f.status, pedidos: f.pedidos, pagaEm: ms(f.paga_em) || undefined, como: un(f.como) })).sort((a, b) => b.de - a.de),
    vitrines: t('vitrines').map(v => ({ id: v.id, loja: v.loja, foto: un(v.foto), arte: un(v.arte), fundo: v.fundo, texto: v.texto, tx: un(v.tx), pid: un(v.produto), em: ms(v.em), vistas: x.vistas?.[v.id]?.[0] || 0, toques: x.vistas?.[v.id]?.[1] || 0, denuncia: den.get(v.id) } as Vitrine)).sort((a, b) => b.em - a.em),
    lancamentos: t('lancamentos').map(q => ({ id: q.id, loja: q.loja, tipo: q.tipo, desc: q.descricao, valor: q.valor, em: ms(q.em) })).sort((a, b) => b.em - a.em), cupons: t('cupons').map(q => ({ id: q.id, loja: q.loja, codigo: q.codigo, tipo: q.tipo, valor: q.valor, minimo: q.minimo, ate: ms(q.ate), limite: q.limite, usos: q.usos, ativo: q.ativo })),
    ocorrencias: t('ocorrencias').map(o => ({ id: o.id, pedido: o.pedido, motivo: o.motivo, texto: o.texto, em: ms(o.em), status: o.status, decisao: un(o.decisao) })).sort((a, b) => b.em - a.em),
    avisos: t('avisos').map(a => ({ id: a.id, para: a.usuario || (a.loja ? 'loja:' + a.loja : a.area), titulo: a.titulo, texto: a.texto, link: a.link, em: ms(a.em), lido: a.lido })).sort((a, b) => b.em - a.em), registro: (x.admin?.registro || []).map((r: Linha) => ({ em: ms(r.em), quem: r.quem, oque: r.oque, onde: r.onde })),
    carrinho: local.carrinho, favoritos: [...fav], notas: {} };
}

const jz = JSON.stringify, dif = (a: Linha | undefined, b: Linha) => Object.fromEntries(Object.entries(b).filter(([k, v]) => !a || jz(a[k] ?? null) !== jz(v ?? null)).map(([k, v]) => [k, v ?? null]));
const lojaL = (l: Loja): Linha => ({ nome: l.nome, cat: l.cat, arte: l.arte, c1: l.c1, c2: l.c2, logo: l.logo, capa: l.capaFoto, endereco: l.endereco, fone: l.fone, sobre: l.sobre, geo: l.geo, horario: l.horario, entrega_vupt: l.entrega.vupt, entrega_propria: l.entrega.propria, retirada: l.entrega.retirada, entrega_preco: l.entrega.preco, minimo: l.entrega.minimo, previsao: l.entrega.previsao, pagina: l.link, predio: l.m3, montagem: l.montagem, aberta: l.aberta });
const prodL = (p: Produto): Linha => ({ nome: p.nome, descricao: p.desc, preco: p.preco, de: p.de, cat: p.cat, arte: p.arte, foto: p.foto, tom: p.tom, moto: p.moto, ativo: p.ativo, minimo: p.minimo, codigo: p.codigo, grupos: p.grupos, campos: p.campos || {} });
/** O que mudou entre os dois estados, em ações para o servidor. As regras já anotadas em `ops` mandam; o resto sai da comparação. */
export function acoes(a: Estado, b: Estado): Op[] {
  const ops = b.ops || []; if (ops.length && !ops.every(o => o.junto)) return ops;
  const r: Op[] = [...ops], grava = (t: string, id: string, l: Linha) => { if (Object.keys(l).length) r.push({ fn: 'gravar', args: { p_tabela: t, p_linha: { id, ...l } } }); };
  const lista = <T extends { id: string }>(t: string, x: T[], y: T[], f: (v: T) => Linha, fixo?: (v: T) => Linha) => { const m = new Map(x.map(v => [v.id, v])), n = new Set(y.map(v => v.id)); for (const v of y) { const q = m.get(v.id); if (q === v) continue; const d = dif(q && f(q), f(v)); grava(t, v.id, q ? d : { ...fixo?.(v), ...d }); } for (const v of x) if (!n.has(v.id)) grava(t, v.id, { apagado_em: iso(Date.now()) }); };
  for (const l of b.lojas) { const q = a.lojas.find(z => z.id === l.id); if (!q) continue; lista('grupos', q.grupos, l.grupos, g => ({ nome: g.nome, min: g.min, max: g.max, opcoes: g.opcoes }), () => ({ loja: l.id })); grava('lojas', l.id, dif(lojaL(q), lojaL(l))); }
  const pa = new Map(a.produtos.map(p => [p.id, p])), pb = new Set(b.produtos.map(p => p.id));
  for (const p of b.produtos) { const q = pa.get(p.id); for (const v of p.variacoes) if (!uuid(v.id)) v.id = crypto.randomUUID();
    const vars = p.variacoes.map(v => ({ id: v.id, nome: v.nome, estoque: v.estoque }));
    if (!q) { r.push({ fn: 'salvar_produto', args: { p_loja: p.loja, p_dados: { id: p.id, ...dif(undefined, prodL(p)), estoque: p.estoque, ...(vars.length ? { variacoes: vars } : {}) }, p_versao: null } }); continue; }
    const d: Linha = dif(prodL(q), prodL(p)), nomes = (x: Produto) => x.variacoes.map(v => v.id + v.nome).join(); if (nomes(q) !== nomes(p)) d.variacoes = vars; if (p.estoque === null && q.estoque !== null) d.controla = false;
    if (Object.keys(d).length) r.push({ fn: 'salvar_produto', args: { p_loja: p.loja, p_dados: { id: p.id, ...d }, p_versao: q.versao ?? null } });
    if (p.estoque !== null && p.estoque !== q.estoque) r.push({ fn: 'mudar_estoque', args: { p_produto: p.id, p_quanto: p.estoque - (q.estoque || 0) } });
    for (const v of p.variacoes) { const w = q.variacoes.find(z => z.id === v.id); if (w && w.estoque !== v.estoque) r.push({ fn: 'mudar_estoque', args: { p_produto: p.id, p_quanto: v.estoque - w.estoque, p_variacao: v.id } }); } }
  for (const p of a.produtos) if (!pb.has(p.id)) r.push({ fn: 'salvar_produto', args: { p_loja: p.loja, p_dados: { id: p.id, apagado: true }, p_versao: null } });
  lista('enderecos', a.enderecos, b.enderecos, e => ({ nome: e.nome, rua: e.rua, ref: e.ref, lugar: e.lugar, geo: e.geo }));
  lista('lancamentos', a.lancamentos, b.lancamentos, e => ({ tipo: e.tipo, descricao: e.desc, valor: e.valor, em: iso(e.em) }), e => ({ loja: e.loja }));
  lista('cupons', a.cupons, b.cupons, c => ({ tipo: c.tipo, valor: c.valor, minimo: c.minimo, ate: iso(c.ate), limite: c.limite, ativo: c.ativo }), c => ({ loja: c.loja, codigo: c.codigo }));
  lista('lugares', a.lugares, b.lugares, g => ({ nome: g.nome, preco: g.preco, atende: g.atende }));
  for (const e of b.entregadores) { const q = a.entregadores.find(z => z.id === e.id), f = (z: typeof e) => ({ nome: z.nome, placa: z.placa, fone: z.fone, pix: z.pix, situacao: z.situacao }), d = dif(q && f(q), f(e)); if (Object.keys(d).length) r.push({ fn: 'salvar_entregador', args: { p_dados: { id: e.id, ...d } } }); }
  const ea = a.pessoas.find(p => p.id === b.eu), eb = b.pessoas.find(p => p.id === b.eu); if (ea && eb && (ea.nome !== eb.nome || ea.fone !== eb.fone)) r.push({ fn: 'gravar', args: { p_tabela: 'perfis', p_linha: { nome: eb.nome, fone: eb.fone } } });
  for (const f of new Set([...a.favoritos, ...b.favoritos])) if (a.favoritos.includes(f) !== b.favoritos.includes(f)) r.push({ fn: 'gravar', args: { p_tabela: 'favoritos', p_linha: { loja: f, sim: b.favoritos.includes(f) } } });
  const lidos = b.avisos.filter(x => x.lido && a.avisos.some(y => y.id === x.id && !y.lido)).map(x => x.id); if (lidos.length) r.push({ fn: 'gravar', args: { p_tabela: 'avisos', p_linha: { ids: lidos } } });
  return r;
}
/** Tira as fotos da ação e devolve onde guardar cada uma no aparelho. O banco nunca recebe a imagem. */
export function separaFotos(o: Op): Fotos {
  const f: Fotos = {}, d = o.fn === 'gravar' ? o.args.p_linha : o.args.p_dados; if (!d || !['gravar', 'salvar_produto', 'criar_loja'].includes(o.fn)) return f; const t = o.fn === 'salvar_produto' ? 'produtos' : o.fn === 'criar_loja' ? 'lojas' : o.args.p_tabela;
  const anda = (x: any, c: string) => { for (const k of Object.keys(x)) { const v = x[k]; if (typeof v === 'string' && v.startsWith('data:')) { f[t + '|' + d.id + '|' + c + k] = v; x[k] = null; } else if (v && typeof v === 'object') anda(v, c + k + '.'); else if (!c && v === null && ['foto', 'logo', 'capa'].includes(k)) f[t + '|' + d.id + '|' + k] = ''; } };
  anda(d, ''); return f;
}
