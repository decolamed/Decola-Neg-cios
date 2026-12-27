/**
 * Regras do VUPT. Valores em centavos, datas em milissegundos.
 * Nada aqui toca em tela, rede ou armazenamento: cada ação recebe o estado
 * (uma cópia que pode mudar) e a hora. É isto que vai para o servidor depois.
 */
export const HORA = 3600e3, DIA = 24 * HORA, MIN = 60e3;
export class Erro extends Error {}
const exige = (ok: any, msg: string) => { if (!ok) throw new Erro(msg); };

export type Papel = 'cliente' | 'dono' | 'gerente' | 'funcionario' | 'coordenador' | 'atendimento' | 'financeiro' | 'admin';
export type Status = 'aguardando_pix' | 'aguardando_loja' | 'preparo' | 'pronto' | 'caminho' | 'concluido' | 'recusado' | 'ignorado' | 'cancelado' | 'pix_vencido';
export type Modo = 'vupt' | 'propria' | 'retirada';
export interface Variacao { id: string; nome: string; estoque: number }
export interface Produto { id: string; loja: string; nome: string; desc: string; preco: number; de?: number; cat: string; arte: string; foto?: string; estoque: number | null; minimo: number; ativo: boolean; variacoes: Variacao[]; adicionais: { nome: string; preco: number }[]; codigo?: string; moto: boolean; campos?: Record<string, string> }
export interface Item { pid: string; nome: string; arte: string; foto?: string; qtd: number; unit: number; adic: string[]; obs?: string; vid?: string; vnome?: string }
export interface Reclamacao { motivo: string; texto: string; valor: number; em: number; status: 'aberta' | 'resolvida'; resposta?: string; decisao?: string; devolvido?: number; responsavel?: string }
export interface Pedido { id: string; num: number; loja: string; uid: string; nome: string; fone: string; itens: Item[]; produtos: number; desconto: number; cupom?: string; frete: number; total: number; modo: Modo; endereco?: string; ref?: string; lugar?: string; status: Status; t: Partial<Record<Status, number>>; prazo: number; codigo: string; fixa: number; pct: number; motivo?: string; entregador?: string; reclamacao?: Reclamacao; nota?: number; comentario?: string; respostaLoja?: string; peloLink?: boolean }
export interface Venda { id: string; num: number; loja: string; itens: Item[]; bruto: number; desconto: number; total: number; pag: string; por: string; cliente?: string; em: number; cancel?: { motivo: string; por: string; status: 'pedido' | 'aprovado' | 'negado' } }
export interface Mov { id: string; loja: string; tipo: 'venda' | 'taxa' | 'reembolso' | 'saque' | 'ajuste'; ref: string; desc: string; valor: number; em: number; libera: number; retido?: number }
export interface Loja { id: string; nome: string; cat: string; arte: string; c1: string; c2: string; dono: string; status: 'analise' | 'ativa' | 'pausada'; aberta: boolean; fechadaAte: number; bloqueada: boolean; ignorados: number[]; devendo: number; apelo?: string; endereco: string; fone: string; sobre: string; pix: string; titular: string; doc: string; horario: { abre: string; fecha: string; on: boolean }[]; entrega: { vupt: boolean; propria: boolean; retirada: boolean; preco: number; minimo: number; previsao: string }; link: { modelo: string; cor: string; botao: string; fundo: string; letra: string; frase: string; acao: string; secoes: string[] }; m3: { m: string; c1: string; c2: string; w: string; g: string; nome: string }; desde: number; gratisAte: number; pagoAte?: number }
export interface Membro { id: string; loja?: string; nome: string; fone: string; email: string; papel: Papel; pode: string[]; ativo: boolean }
export interface Endereco { id: string; uid: string; nome: string; rua: string; ref: string; lugar: string }
export interface Aviso { id: string; para: string; titulo: string; texto: string; link: string; em: number; lido?: boolean }
export interface Estado {
  v: number; desvio: number; seq: number; eu: string | null;
  config: { fixa: number; pct: number; pixCusto: number; mensalidade: number; mesesGratis: number; aceitarMin: number; pixMin: number; saqueHoras: number; saqueMin: number; ignoradosDias: number; faixa: string };
  lugares: { id: string; nome: string; equipe: number; vupt: number; atende: boolean }[];
  entregadores: { id: string; nome: string; placa: string; fone: string; situacao: 'livre' | 'folga' }[];
  categorias: string[]; lojas: Loja[]; produtos: Produto[]; pessoas: Membro[]; enderecos: Endereco[]; pedidos: Pedido[]; vendas: Venda[]; movs: Mov[];
  lancamentos: { id: string; loja: string; tipo: 'entrada' | 'saida'; desc: string; valor: number; em: number }[];
  cupons: { id: string; loja: string; codigo: string; tipo: 'valor' | 'pct'; valor: number; minimo: number; ate: number; limite: number; usos: number; ativo: boolean }[];
  ocorrencias: { id: string; pedido: string; motivo: string; texto: string; em: number; status: 'aberta' | 'resolvida'; decisao?: string }[];
  vuptMovs: { id: string; desc: string; ref: string; valor: number; em: number }[];
  repasses: { id: string; valor: number; em: number; corridas: number }[];
  avisos: Aviso[]; registro: { em: number; quem: string; oque: string; onde: string }[];
  carrinho: { loja: string; itens: Item[]; peloLink?: boolean } | null; favoritos: string[]; notas: Record<string, string>;
}
export const REGRAS = { fixa: 299, pct: 4, pixCusto: 199, mensalidade: 1990, mesesGratis: 2, aceitarMin: 10, pixMin: 10, saqueHoras: 24, saqueMin: 2000, ignoradosDias: 30, faixa: '' };

/* ---------- contas ---------- */
export const pctDe = (valor: number, pct: number) => Math.round(valor * pct / 100);
export const unitario = (p: Produto, adic: string[]) => p.preco + p.adicionais.filter(a => adic.includes(a.nome)).reduce((s, a) => s + a.preco, 0);
export const somaItens = (i: Item[]) => i.reduce((s, x) => s + x.unit * x.qtd, 0);
export const liquido = (p: Pedido) => p.produtos - p.desconto - p.fixa - p.pct + (p.modo === 'propria' ? p.frete : 0);
export const estoqueDe = (p: Produto, vid?: string): number => p.variacoes.length ? (vid ? p.variacoes.find(v => v.id === vid)?.estoque ?? 0 : p.variacoes.reduce((s, v) => s + v.estoque, 0)) : p.estoque ?? Infinity;
export const disponivel = (p: Produto) => p.ativo && estoqueDe(p) > 0;
export const estoqueBaixo = (p: Produto) => estoqueDe(p) !== Infinity && estoqueDe(p) <= p.minimo;
const minutos = (h: string) => { const [a, b] = h.split(':').map(Number); return a * 60 + b; };
/** Aberta de fato: loja liberada, sem castigo, ligada pelo dono e dentro do horário. */
export function situacao(l: Loja, agora: number): { aberta: boolean; texto: string } {
  if (l.status === 'analise') return { aberta: false, texto: 'Em análise' };
  if (l.status === 'pausada') return { aberta: false, texto: 'Fora do ar' };
  if (l.bloqueada) return { aberta: false, texto: 'Fechada' };
  if (l.fechadaAte > agora) return { aberta: false, texto: 'Volta amanhã' };
  if (!l.aberta) return { aberta: false, texto: 'Fechada agora' };
  const d = new Date(agora), h = l.horario[d.getDay()], m = d.getHours() * 60 + d.getMinutes();
  if (!h?.on) return { aberta: false, texto: 'Não abre hoje' };
  const a = minutos(h.abre), f = minutos(h.fecha), dentro = f > a ? m >= a && m < f : m >= a || m < f;
  return dentro ? { aberta: true, texto: 'Aberta até ' + hora(h.fecha) } : { aberta: false, texto: 'Abre às ' + hora(h.abre) };
}
const hora = (h: string) => { const [a, b] = h.split(':'); return +a + 'h' + (b === '00' ? '' : b); };
export function saldo(s: Estado, loja: string, agora: number) {
  let livre = 0, liberar = 0, retido = 0;
  for (const m of s.movs) if (m.loja === loja) { const r = Math.min(m.retido || 0, Math.max(0, m.valor)); retido += r; const v = m.valor - r; if (m.libera <= agora) livre += v; else liberar += v; }
  return { livre, liberar, retido };
}
export function frete(s: Estado, l: Loja, modo: Modo, lugar?: string): number {
  if (modo === 'retirada') return 0;
  if (modo === 'propria') { exige(l.entrega.propria, 'Esta loja não faz entrega própria.'); return l.entrega.preco; }
  const g = s.lugares.find(x => x.id === lugar); exige(l.entrega.vupt, 'Esta loja não usa a Entrega VUPT.'); exige(g?.atende, 'A Entrega VUPT ainda não chega neste endereço.'); return g!.equipe + g!.vupt;
}
export function descontoCupom(s: Estado, loja: string, codigo: string, produtos: number, agora: number): number {
  if (!codigo) return 0; const c = s.cupons.find(x => x.loja === loja && x.codigo === codigo.trim().toUpperCase());
  exige(c && c.ativo, 'Este cupom não vale nesta loja.'); exige(c!.ate > agora, 'Este cupom já venceu.'); exige(c!.usos < c!.limite, 'Este cupom acabou.'); exige(produtos >= c!.minimo, 'Cupom para compras a partir de ' + rs(c!.minimo) + '.');
  return Math.min(produtos, c!.tipo === 'valor' ? c!.valor : pctDe(produtos, c!.valor));
}
export const rs = (c: number) => (c < 0 ? '− ' : '') + 'R$\u00a0' + (Math.abs(c) / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/* ---------- utilidades do estado ---------- */
const nid = (s: Estado) => 'x' + (++s.seq).toString(36);
const L = (s: Estado, id: string) => { const l = s.lojas.find(x => x.id === id); exige(l, 'Loja não encontrada.'); return l!; };
const P = (s: Estado, id: string) => { const p = s.pedidos.find(x => x.id === id); exige(p, 'Pedido não encontrado.'); return p!; };
export const avisa = (s: Estado, para: string, titulo: string, texto: string, link: string, em: number) => { s.avisos.unshift({ id: nid(s), para, titulo, texto, link, em }); s.avisos.length = Math.min(s.avisos.length, 200); };
export const registra = (s: Estado, quem: string, oque: string, onde: string, em: number) => { s.registro.unshift({ em, quem, oque, onde }); s.registro.length = Math.min(s.registro.length, 300); };
const mov = (s: Estado, m: Omit<Mov, 'id'>) => s.movs.unshift({ id: nid(s), ...m });
const vupt = (s: Estado, desc: string, ref: string, valor: number, em: number) => s.vuptMovs.unshift({ id: nid(s), desc, ref, valor, em });
function mexe(s: Estado, itens: Item[], sinal: 1 | -1) {
  for (const i of itens) { const p = s.produtos.find(x => x.id === i.pid); if (!p) continue; const v = p.variacoes.find(x => x.id === i.vid); if (v) v.estoque += sinal * i.qtd; else if (p.estoque !== null && !p.variacoes.length) p.estoque += sinal * i.qtd; }
}
function confere(s: Estado, itens: Item[]) {
  const q: Record<string, number> = {};
  for (const i of itens) { const p = s.produtos.find(x => x.id === i.pid); exige(p && p.ativo, i.nome + ' não está disponível.'); exige(!p!.variacoes.length || i.vid, 'Escolha a opção de ' + i.nome + '.'); const k = i.pid + (i.vid || ''); q[k] = (q[k] || 0) + i.qtd; exige(Number.isInteger(i.qtd) && i.qtd > 0, 'Quantidade inválida.'); exige(q[k] <= estoqueDe(p!, i.vid), 'Só restam ' + estoqueDe(p!, i.vid) + ' de ' + i.nome + '.'); }
}
const meiaNoite = (t: number) => { const d = new Date(t); d.setHours(24, 0, 0, 0); return d.getTime(); };
const vai = (p: Pedido, st: Status, t: number) => { p.status = st; p.t[st] = t; };

/* ---------- pedido ---------- */
export function criaPedido(s: Estado, a: { uid: string; nome: string; fone: string; loja: string; itens: Item[]; modo: Modo; endereco?: string; ref?: string; lugar?: string; cupom?: string; peloLink?: boolean; codigo: string }, t: number): Pedido {
  const l = L(s, a.loja); exige(situacao(l, t).aberta, 'A loja está fechada agora.'); exige(a.itens.length, 'Seu carrinho está vazio.'); exige(a.nome.trim() && a.fone.trim(), 'Informe nome e celular.');
  const itens = a.itens.map(i => { const p = s.produtos.find(x => x.id === i.pid); exige(p && p.loja === a.loja, 'Cada pedido é de uma loja só.'); return { ...i, unit: unitario(p!, i.adic) }; });
  confere(s, itens); const produtos = somaItens(itens); exige(produtos >= l.entrega.minimo, 'O pedido mínimo desta loja é ' + rs(l.entrega.minimo) + '.');
  if (a.modo === 'retirada') exige(l.entrega.retirada, 'Esta loja não faz retirada.'); else exige(a.endereco, 'Escolha o endereço.');
  if (a.modo === 'vupt') exige(itens.every(i => s.produtos.find(p => p.id === i.pid)!.moto), 'Um dos produtos não cabe na moto. Escolha outra forma de receber.');
  const f = frete(s, l, a.modo, a.lugar), desconto = descontoCupom(s, a.loja, a.cupom || '', produtos, t);
  const p: Pedido = { id: nid(s), num: 4600 + s.pedidos.length, loja: a.loja, uid: a.uid, nome: a.nome, fone: a.fone, itens, produtos, desconto, cupom: desconto ? a.cupom!.trim().toUpperCase() : undefined, frete: f, total: produtos - desconto + f, modo: a.modo, endereco: a.endereco, ref: a.ref, lugar: a.lugar, status: 'aguardando_pix', t: { aguardando_pix: t }, prazo: t + s.config.pixMin * MIN, codigo: a.codigo, fixa: s.config.fixa, pct: pctDe(produtos - desconto, s.config.pct), peloLink: a.peloLink };
  mexe(s, itens, -1); s.pedidos.unshift(p); return p;
}
export function pixCaiu(s: Estado, id: string, t: number) {
  const p = P(s, id); exige(p.status === 'aguardando_pix' && p.prazo > t, 'Este Pix já venceu.'); vai(p, 'aguardando_loja', t); p.prazo = t + s.config.aceitarMin * MIN;
  const c = s.cupons.find(x => x.loja === p.loja && x.codigo === p.cupom); if (c) c.usos++;
  avisa(s, 'loja:' + p.loja, 'Pedido novo #' + p.num, 'Responda em ' + s.config.aceitarMin + ' minutos. ' + rs(p.total), '/g/pedido/' + p.id, t);
}
export function aceita(s: Estado, id: string, t: number) { const p = P(s, id); exige(p.status === 'aguardando_loja', 'Este pedido já foi respondido.'); exige(p.prazo > t, 'O tempo para aceitar acabou.'); vai(p, 'preparo', t); avisa(s, p.uid, 'Pedido aceito', L(s, p.loja).nome + ' já está preparando.', '/pedido/' + p.id, t); }
/** Cliente recebe tudo de volta. Quem paga a tarifa do Pix muda conforme o motivo. */
function devolve(s: Estado, p: Pedido, st: Status, motivo: string, t: number) { vai(p, st, t); p.motivo = motivo; mexe(s, p.itens, 1); const c = s.cupons.find(x => x.loja === p.loja && x.codigo === p.cupom); if (c && c.usos) c.usos--; vupt(s, 'Tarifa do Pix de pedido devolvido', '#' + p.num, -s.config.pixCusto, t); }
export function recusa(s: Estado, id: string, motivo: string, esgotados: string[], t: number) {
  const p = P(s, id); exige(p.status === 'aguardando_loja', 'Este pedido já foi respondido.'); devolve(s, p, 'recusado', motivo, t);
  mov(s, { loja: p.loja, tipo: 'taxa', ref: '#' + p.num, desc: 'Pix do pedido recusado', valor: -s.config.pixCusto, em: t, libera: t }); vupt(s, 'Tarifa cobrada da loja', '#' + p.num, s.config.pixCusto, t);
  for (const id of esgotados) { const x = s.produtos.find(q => q.id === id && q.loja === p.loja); if (x) x.ativo = false; }
  avisa(s, p.uid, 'Devolvemos ' + rs(p.total), L(s, p.loja).nome + ' não conseguiu aceitar o pedido.', '/pedido/' + p.id, t);
}
function ignora(s: Estado, p: Pedido, t: number) {
  const l = L(s, p.loja); devolve(s, p, 'ignorado', 'A loja não respondeu a tempo.', t);
  l.ignorados = l.ignorados.filter(x => x > t - s.config.ignoradosDias * DIA); l.ignorados.push(t); l.devendo += s.config.pixCusto;
  avisa(s, p.uid, 'Devolvemos ' + rs(p.total), l.nome + ' não respondeu a tempo.', '/pedido/' + p.id, t);
  if (l.ignorados.length >= 2) { l.bloqueada = true; registra(s, 'Sistema', 'Bloqueou a loja por 2 pedidos ignorados', l.nome, t); avisa(s, 'loja:' + l.id, 'Loja bloqueada', 'Foram 2 pedidos sem resposta. Pague as taxas e peça autorização.', '/g', t); avisa(s, 'admin', l.nome + ' foi bloqueada', '2 pedidos ignorados.', '/a/loja/' + l.id, t); }
  else { l.fechadaAte = meiaNoite(t); registra(s, 'Sistema', 'Fechou a loja até amanhã', l.nome, t); avisa(s, 'loja:' + l.id, 'Sua loja fechou por hoje', 'O pedido #' + p.num + ' ficou sem resposta.', '/g', t); }
}
export function cancelaCliente(s: Estado, id: string, motivo: string, t: number) { const p = P(s, id); if (p.status === 'aguardando_pix') { vai(p, 'cancelado', t); p.motivo = motivo; mexe(s, p.itens, 1); return; } exige(p.status === 'aguardando_loja', 'A loja já aceitou. Fale com ela ou abra uma reclamação.'); devolve(s, p, 'cancelado', motivo, t); avisa(s, 'loja:' + p.loja, 'Pedido #' + p.num + ' cancelado', 'O cliente desistiu antes de você aceitar.', '/g/pedido/' + p.id, t); }
export function pronto(s: Estado, id: string, t: number) { const p = P(s, id); exige(p.status === 'preparo', 'Este pedido não está em preparo.'); vai(p, 'pronto', t); avisa(s, p.uid, p.modo === 'retirada' ? 'Pode retirar suas compras' : 'Seu pedido está pronto', L(s, p.loja).nome, '/pedido/' + p.id, t); if (p.modo === 'vupt') avisa(s, 'entregas', 'Corrida #' + p.num, L(s, p.loja).nome + ' para ' + p.endereco, '/e/corrida/' + p.id, t); }
export function saiu(s: Estado, id: string, entregador: string | undefined, t: number) { const p = P(s, id); exige(p.status === 'pronto' && p.modo !== 'retirada', 'O pedido ainda não está pronto para sair.'); if (p.modo === 'vupt') { exige(entregador, 'Escolha o entregador.'); p.entregador = entregador; } vai(p, 'caminho', t); avisa(s, p.uid, 'Seu pedido saiu para entrega', L(s, p.loja).nome, '/pedido/' + p.id, t); }
export function conclui(s: Estado, id: string, codigo: string | null, t: number) {
  const p = P(s, id); exige(p.status === (p.modo === 'retirada' ? 'pronto' : 'caminho'), 'Este pedido ainda não pode ser concluído.');
  if (p.modo !== 'vupt') exige((codigo || '').trim() === p.codigo, 'Código errado. Peça os 4 números ao cliente.');
  vai(p, 'concluido', t); mov(s, { loja: p.loja, tipo: 'venda', ref: '#' + p.num, desc: 'Pedido de ' + p.nome, valor: liquido(p), em: t, libera: t + s.config.saqueHoras * HORA }); retem(s, p);
  vupt(s, 'Taxa por pedido', '#' + p.num, p.fixa, t); vupt(s, s.config.pct + '% dos produtos', '#' + p.num, p.pct, t);
  if (p.modo === 'vupt') vupt(s, 'Parte da entrega', '#' + p.num, s.lugares.find(g => g.id === p.lugar)?.vupt || 0, t);
  avisa(s, p.uid, 'Pedido entregue', 'Conte como foi.', '/pedido/' + p.id, t);
}
export function reclama(s: Estado, id: string, motivo: string, texto: string, valor: number, t: number) {
  const p = P(s, id); exige(['caminho', 'concluido', 'preparo', 'pronto'].includes(p.status), 'Este pedido não aceita reclamação.'); exige(!p.reclamacao, 'Já existe uma reclamação neste pedido.'); exige(valor > 0 && valor <= p.total, 'Valor inválido.');
  p.reclamacao = { motivo, texto, valor, em: t, status: 'aberta' }; retem(s, p); avisa(s, 'loja:' + p.loja, 'Reclamação no #' + p.num, motivo, '/g/pedido/' + p.id, t); avisa(s, 'admin', 'Reclamação no #' + p.num, motivo, '/a/pedido/' + p.id, t);
}
const retem = (s: Estado, p: Pedido) => { const m = s.movs.find(x => x.tipo === 'venda' && x.loja === p.loja && x.ref === '#' + p.num); if (m) m.retido = p.reclamacao?.status === 'aberta' ? p.reclamacao.valor : 0; };
export function decide(s: Estado, id: string, a: { devolver: number; responsavel: string; quem: string }, t: number) {
  const p = P(s, id), r = p.reclamacao; exige(r?.status === 'aberta', 'Não há reclamação aberta.'); exige(a.devolver >= 0 && a.devolver <= p.total, 'Valor inválido.');
  r!.status = 'resolvida'; r!.devolvido = a.devolver; r!.responsavel = a.responsavel; r!.decisao = a.devolver ? 'Devolvemos ' + rs(a.devolver) : 'Encerrada sem devolução'; retem(s, p);
  if (a.devolver) { if (a.responsavel === 'Loja') mov(s, { loja: p.loja, tipo: 'reembolso', ref: '#' + p.num, desc: 'Devolução ao cliente', valor: -a.devolver, em: t, libera: t }); else vupt(s, 'Devolução por conta de ' + a.responsavel, '#' + p.num, -a.devolver, t); }
  registra(s, a.quem, r!.decisao!, 'Pedido #' + p.num, t); avisa(s, p.uid, 'Sua reclamação foi decidida', r!.decisao!, '/pedido/' + p.id, t); avisa(s, 'loja:' + p.loja, 'Reclamação do #' + p.num + ' encerrada', r!.decisao! + '. Responsável: ' + a.responsavel, '/g/pedido/' + p.id, t);
}
/** Roda a cada segundo: vence Pix e pedidos sem resposta. Devolve true se mudou algo. */
export function relogio(s: Estado, t: number): boolean {
  let m = false;
  for (const p of [...s.pedidos].reverse()) { if (p.prazo > t) continue; if (p.status === 'aguardando_pix') { vai(p, 'pix_vencido', p.prazo); mexe(s, p.itens, 1); m = true; } else if (p.status === 'aguardando_loja') { ignora(s, p, p.prazo); m = true; } }
  for (const l of s.lojas) { // um pedido ignorado: a taxa sai do saldo quando a loja volta
    if (!l.bloqueada && l.devendo && l.fechadaAte && l.fechadaAte <= t) { mov(s, { loja: l.id, tipo: 'taxa', ref: 'Ignorado', desc: 'Pix do pedido sem resposta', valor: -l.devendo, em: l.fechadaAte, libera: l.fechadaAte }); vupt(s, 'Tarifa cobrada da loja', l.nome, l.devendo, l.fechadaAte); l.devendo = 0; l.fechadaAte = 0; m = true; }
    const vence = l.pagoAte || l.gratisAte; if (l.status === 'ativa' && vence < t) { const c = s.config.mensalidade; if (saldo(s, l.id, t).livre >= c) pagaMensalidade(s, l.id, 'saldo', t); else { l.status = 'pausada'; avisa(s, 'loja:' + l.id, 'Mensalidade atrasada', 'Pague ' + rs(c) + ' para voltar a receber pedidos.', '/g', t); } m = true; }
  }
  return m;
}
export function pagaTaxas(s: Estado, loja: string, como: 'pix' | 'saldo', t: number) { const l = L(s, loja); exige(l.devendo > 0, 'Não há taxa para pagar.'); if (como === 'saldo') { exige(saldo(s, loja, t).livre >= l.devendo, 'O saldo disponível não cobre as taxas.'); mov(s, { loja, tipo: 'taxa', ref: 'Desbloqueio', desc: 'Taxas de pedidos ignorados', valor: -l.devendo, em: t, libera: t }); } vupt(s, 'Tarifa cobrada da loja', l.nome, l.devendo, t); l.devendo = 0; avisa(s, 'admin', l.nome + ' pagou as taxas', 'Falta autorizar a reabertura.', '/a/loja/' + l.id, t); }
export function autoriza(s: Estado, loja: string, quem: string, t: number) { const l = L(s, loja); exige(l.bloqueada, 'A loja não está bloqueada.'); exige(!l.devendo, 'A loja ainda não pagou as taxas.'); l.bloqueada = false; l.ignorados = []; l.fechadaAte = 0; l.apelo = undefined; registra(s, quem, 'Autorizou a reabertura', l.nome, t); avisa(s, 'loja:' + l.id, 'Loja liberada', 'Você já pode receber pedidos.', '/g', t); }
export function pagaMensalidade(s: Estado, loja: string, como: 'pix' | 'saldo', t: number) { const l = L(s, loja), c = s.config.mensalidade; if (como === 'saldo') { exige(saldo(s, loja, t).livre >= c, 'O saldo disponível não cobre a mensalidade.'); mov(s, { loja, tipo: 'taxa', ref: 'Mensalidade', desc: 'Mensalidade VUPT', valor: -c, em: t, libera: t }); } vupt(s, 'Mensalidade', l.nome, c, t); const base = Math.max(t, l.pagoAte || l.gratisAte); const d = new Date(base); d.setMonth(d.getMonth() + 1); l.pagoAte = d.getTime(); if (l.status === 'pausada') l.status = 'ativa'; }
export function saca(s: Estado, loja: string, valor: number, m: Membro, t: number) { const l = L(s, loja); exige(m.papel === 'dono' && m.loja === loja, 'Só o dono da loja pode sacar.'); exige(l.pix, 'Cadastre a chave Pix antes.'); exige(valor >= s.config.saqueMin, 'O saque mínimo é ' + rs(s.config.saqueMin) + '.'); exige(valor <= saldo(s, loja, t).livre, 'O valor passa do saldo disponível.'); mov(s, { loja, tipo: 'saque', ref: 'Saque', desc: 'Pix para ' + l.titular, valor: -valor, em: t, libera: t }); registra(s, m.nome, 'Sacou ' + rs(valor), l.nome, t); }

/* ---------- entregas ---------- */
/** Parte da equipe de motos nas entregas concluídas, menos o que já foi repassado. */
export function aRepassar(s: Estado) { const c = s.pedidos.filter(p => p.modo === 'vupt' && p.status === 'concluido'); return { valor: c.reduce((a, p) => a + p.frete, 0) - s.vuptMovs.filter(m => m.desc === 'Parte da entrega').reduce((a, m) => a + m.valor, 0) - s.repasses.reduce((a, r) => a + r.valor, 0), corridas: c.length - s.repasses.reduce((a, r) => a + r.corridas, 0) }; }
export function repassa(s: Estado, quem: string, t: number) { const r = aRepassar(s); exige(r.valor > 0, 'Não há nada para repassar.'); s.repasses.unshift({ id: nid(s), valor: r.valor, corridas: r.corridas, em: t }); registra(s, quem, 'Repassou ' + rs(r.valor), 'Equipe de entregas', t); avisa(s, 'entregas', 'Repasse de ' + rs(r.valor), r.corridas + ' corridas.', '/e/historico', t); }
/** Entrega que não deu certo: volta para a mesa do coordenador e a administração decide o dinheiro. */
export function ocorre(s: Estado, id: string, motivo: string, texto: string, t: number) { const p = P(s, id); exige(p.modo === 'vupt', 'Só entregas VUPT têm ocorrência.'); exige(!s.ocorrencias.some(o => o.pedido === id && o.status === 'aberta'), 'Já existe uma ocorrência aberta.'); s.ocorrencias.unshift({ id: nid(s), pedido: id, motivo, texto, em: t, status: 'aberta' }); avisa(s, 'admin', 'Ocorrência no #' + p.num, motivo, '/a/ocorrencias', t); avisa(s, 'loja:' + p.loja, 'Problema na entrega do #' + p.num, motivo, '/g/pedido/' + id, t); }
export function resolve(s: Estado, id: string, decisao: string, quem: string, t: number) { const o = s.ocorrencias.find(x => x.id === id); exige(o?.status === 'aberta', 'Esta ocorrência já foi resolvida.'); exige(decisao.trim(), 'Escreva a decisão.'); o!.status = 'resolvida'; o!.decisao = decisao.trim(); registra(s, quem, 'Resolveu ocorrência: ' + decisao.trim(), 'Pedido #' + P(s, o!.pedido).num, t); avisa(s, 'entregas', 'Ocorrência resolvida', decisao.trim(), '/e/ocorrencias', t); }

/* ---------- balcão ---------- */
export function vende(s: Estado, a: { loja: string; itens: Item[]; desconto: number; pag: string; por: string; cliente?: string }, t: number): Venda {
  exige(a.itens.length, 'Coloque um produto na venda.'); confere(s, a.itens); const bruto = somaItens(a.itens); exige(a.desconto >= 0 && a.desconto <= bruto, 'Desconto maior que a venda.');
  const v: Venda = { id: nid(s), num: 800 + s.vendas.length, loja: a.loja, itens: a.itens, bruto, desconto: a.desconto, total: bruto - a.desconto, pag: a.pag, por: a.por, cliente: a.cliente, em: t }; mexe(s, a.itens, -1); s.vendas.unshift(v); return v;
}
export function cancelaVenda(s: Estado, id: string, motivo: string, por: string, direto: boolean, t: number) { const v = s.vendas.find(x => x.id === id)!; exige(v && (!v.cancel || v.cancel.status === 'negado'), 'Esta venda já tem um cancelamento.'); exige(motivo.trim(), 'Diga o motivo.'); v.cancel = { motivo, por, status: direto ? 'aprovado' : 'pedido' }; if (direto) mexe(s, v.itens, 1); else avisa(s, 'loja:' + v.loja, por + ' pediu para cancelar uma venda', '#' + v.num + ', ' + rs(v.total), '/g/venda/' + v.id, t); }
export function decideVenda(s: Estado, id: string, sim: boolean) { const v = s.vendas.find(x => x.id === id)!; exige(v?.cancel?.status === 'pedido', 'Não há pedido de cancelamento.'); v.cancel!.status = sim ? 'aprovado' : 'negado'; if (sim) mexe(s, v.itens, 1); }

/* ---------- quem pode o quê ---------- */
export const PERMISSOES = [['pedidos', 'Atender pedidos'], ['vender', 'Vender no balcão'], ['desconto', 'Dar desconto'], ['cancelar', 'Cancelar venda sem pedir'], ['produtos', 'Mudar produtos'], ['financeiro', 'Ver financeiro'], ['loja', 'Mudar a loja'], ['equipe', 'Mudar a equipe']];
export const pode = (m: Membro | null | undefined, o: string) => !!m && m.ativo && (m.papel === 'admin' || m.papel === 'dono' ? true : o === 'saque' ? false : m.papel === 'gerente' ? true : m.pode.includes(o));
export const vaiPara = (m: Membro): string => m.papel === 'coordenador' ? '/e' : ['admin', 'atendimento', 'financeiro'].includes(m.papel) ? '/a' : m.loja ? '/g' : '/';
