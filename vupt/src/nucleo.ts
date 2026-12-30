/**
 * Regras do VUPT. Valores em centavos, datas em milissegundos.
 * Nada aqui toca em tela, rede ou armazenamento: cada ação recebe o estado
 * (uma cópia que pode mudar) e a hora. É isto que vai para o servidor depois.
 */
export const HORA = 3600e3, DIA = 24 * HORA, MIN = 60e3;
export class Erro extends Error {}
/** Ação equivalente no servidor. Só é anotada quando o app está ligado a ele (`s.ops`); sem servidor, nada muda. */
export interface Op { fn: string; args: Record<string, any>; junto?: boolean }
export const nota = (s: Estado, fn: string, args: Record<string, any>, junto = false) => { if (s.ops) s.ops.push({ fn, args, junto }); };
const acao = (s: Estado, id: string, a: string, d: Record<string, any> = {}) => nota(s, 'pedido_acao', { p_pedido: id, p_acao: a, p_dados: d });
/** Número curto na demonstração; com servidor, um que nunca se repete entre aparelhos. */
export const novoId = (s: Estado, pre: string) => s.ops ? crypto.randomUUID() : pre + (++s.seq);
const exige = (ok: any, msg: string) => { if (!ok) throw new Erro(msg); };

export type Papel = 'cliente' | 'dono' | 'gerente' | 'funcionario' | 'coordenador' | 'entregador' | 'atendimento' | 'financeiro' | 'admin';
export type Status = 'aguardando_pix' | 'aguardando_loja' | 'preparo' | 'pronto' | 'caminho' | 'concluido' | 'recusado' | 'ignorado' | 'cancelado' | 'pix_vencido';
export type Modo = 'vupt' | 'propria' | 'retirada';
export interface Variacao { id: string; nome: string; estoque: number }
export interface Produto { id: string; loja: string; nome: string; desc: string; preco: number; de?: number; cat: string; arte: string; foto?: string; estoque: number | null; minimo: number; ativo: boolean; variacoes: Variacao[]; grupos: { id: string; max?: number }[]; tom?: number; codigo?: string; versao?: number; moto: boolean; campos?: Record<string, string> }
/** O que o cliente escolhe (frutas, ponto da carne, extras). Mora na loja e vale para vários produtos. */
export interface Grupo { id: string; nome: string; min: number; max: number; opcoes: { nome: string; preco: number; ativo: boolean }[] }
export interface Item { pid: string; nome: string; arte: string; foto?: string; qtd: number; unit: number; adic: string[]; obs?: string; vid?: string; vnome?: string; tom?: number }
export interface Reclamacao { motivo: string; texto: string; valor: number; em: number; status: 'aberta' | 'resolvida'; resposta?: string; decisao?: string; devolvido?: number; responsavel?: string }
/** Quem recebeu o Pix devolve por fora; o app só acompanha. */
export interface Devolucao { valor: number; motivo: string; quem: 'Loja' | 'Entregador'; em: number; status: 'pendente' | 'feita' | 'confirmada'; feitaEm?: number; naoCaiu?: boolean }
export interface Corrida { st: 'pedida' | 'aceita' | 'paga' | 'recebida'; em: number; recusas: string[]; naoCaiu?: boolean; coord?: boolean; enviada?: number }
export interface Pedido { id: string; num: number; loja: string; uid: string; nome: string; fone: string; itens: Item[]; produtos: number; desconto: number; cupom?: string; frete: number; total: number; modo: Modo; endereco?: string; ref?: string; lugar?: string; geo?: string; cobrou?: boolean; status: Status; t: Partial<Record<Status, number>>; prazo: number; codigo: string; naoAchou?: number; lembrou?: boolean; insistiu?: boolean; corrida?: Corrida; devolucao?: Devolucao; fatura?: string; motivo?: string; entregador?: string; reclamacao?: Reclamacao; nota?: number; comentario?: string; respostaLoja?: string; peloLink?: boolean; pix?: { chave: string; titular: string } }
export interface Venda { id: string; num: number; conferir?: string; loja: string; itens: Item[]; bruto: number; desconto: number; total: number; pag: string; por: string; cliente?: string; em: number; cancel?: { motivo: string; por: string; status: 'pedido' | 'aprovado' | 'negado' } }
/** Cobrança mensal do plano. `base` são as vendas contabilizadas do período. */
export interface Fatura { id: string; loja: string; plano: Plano; de: number; ate: number; base: number; pct: number; credito: number; valor: number; vence: number; status: 'aberta' | 'paga' | 'recusada' | 'isenta'; pedidos: number; pagaEm?: number; como?: string }
export type Plano = 'fixo' | 'porcentagem';
export type Forma = 'cartao' | 'pixauto';
/** Página própria. O modelo dá a montagem; tudo aqui a loja pode trocar. */
export type Modelo = 'cardapio' | 'monte' | 'moda' | 'mercado' | 'loja';
export interface Pagina { modelo: Modelo; cor: string; botao: string; fundo: string; letra: string; forma: 'reto' | 'suave' | 'redondo'; frase: string; sub: string; acao: string; faixa: string; sobre: string; insta: string; secoes: string[]; catArte: Record<string, string>; fotoSobre?: string; banner2?: string; banner2t: string }
/** Texto escrito em cima da foto. Posição e tamanho em % da largura e da altura, para ficar igual em qualquer tela. */
export interface TextoV { x: number; y: number; tam: number; cor: string; faixa: boolean; letra: string }
/** Publicação que fica 24 horas no ar. O preço nunca é digitado: vem do produto marcado. */
export interface Vitrine { id: string; loja: string; foto?: string; arte?: string; fundo: string; texto: string; tx?: TextoV; pid?: string; em: number; vistas: number; toques: number; denuncia?: string }
export interface Loja { id: string; nome: string; cat: string; arte: string; c1: string; c2: string; dono: string; status: 'ativa' | 'pausada'; aberta: boolean; fechadaAte: number; bloqueada: boolean; ignorados: number[]; motivoBloqueio?: string; apelo?: string; logo?: string; capaFoto?: string; endereco: string; fone: string; sobre: string; pix: string; titular: string; doc: string; horario: { abre: string; fecha: string; on: boolean }[]; entrega: { vupt: boolean; propria: boolean; retirada: boolean; preco: number; minimo: number; previsao: string }; link: Pagina; geo?: string; m3: { m: string; c1: string; c2: string; w: string; g: string; nome: string }; desde: number; gratisAte: number; plano: Plano; planoNovo?: Plano; cobranca: { forma: Forma | ''; recusa?: boolean }; apurado: number; credito: number; grupos: Grupo[]; montagem?: number; pausaPor?: 'fatura' | 'admin' }
export interface Membro { id: string; loja?: string; nome: string; fone: string; email: string; papel: Papel; pode: string[]; ativo: boolean; ent?: string }
export interface Endereco { id: string; uid: string; nome: string; rua: string; ref: string; lugar: string; geo?: string }
export interface Aviso { id: string; para: string; titulo: string; texto: string; link: string; em: number; lido?: boolean }
export interface Estado {
  ops?: Op[];
  v: number; desvio: number; seq: number; eu: string | null;
  config: { mensalidade: number; pct: number; mesesGratis: number; venceDia: number; tolerancia: number; aceitarMin: number; pixMin: number; ignoradosDias: number; faixa: string };
  lugares: { id: string; nome: string; preco: number; atende: boolean }[];
  entregadores: { id: string; nome: string; placa: string; fone: string; pix: string; situacao: 'livre' | 'folga' }[];
  categorias: string[]; lojas: Loja[]; produtos: Produto[]; pessoas: Membro[]; enderecos: Endereco[]; pedidos: Pedido[]; vendas: Venda[]; faturas: Fatura[]; vitrines: Vitrine[];
  lancamentos: { id: string; loja: string; tipo: 'entrada' | 'saida'; desc: string; valor: number; em: number }[];
  cupons: { id: string; loja: string; codigo: string; tipo: 'valor' | 'pct'; valor: number; minimo: number; ate: number; limite: number; usos: number; ativo: boolean }[];
  ocorrencias: { id: string; pedido: string; motivo: string; texto: string; em: number; status: 'aberta' | 'resolvida'; decisao?: string }[];
  avisos: Aviso[]; registro: { em: number; quem: string; oque: string; onde: string }[];
  carrinho: { loja: string; itens: Item[]; peloLink?: boolean } | null; favoritos: string[]; notas: Record<string, string>;
}
/** Mensalidade, porcentagem, vencimento e tolerância são valores de exemplo, ainda não aprovados. */
export const REGRAS = { mensalidade: 3990, pct: 5, mesesGratis: 2, venceDia: 10, tolerancia: 7, aceitarMin: 15, pixMin: 10, ignoradosDias: 30, faixa: '' };

/* ---------- contas ---------- */
export const pctDe = (valor: number, pct: number) => Math.round(valor * pct / 100);
/** Grupos de um produto, só com o que está disponível agora e com o limite daquele produto. */
export const gruposDe = (l: Loja, p: Produto): Grupo[] => p.grupos.flatMap(r => { const g = l.grupos.find(x => x.id === r.id); if (!g) return []; const o = g.opcoes.filter(x => x.ativo); return o.length ? [{ ...g, opcoes: o, max: Math.min(r.max ?? g.max, o.length), min: Math.min(g.min, r.max ?? g.max, o.length) }] : []; });
export const chaveOp = (g: Grupo, nome: string) => g.nome + ': ' + nome;
export const unitario = (l: Loja, p: Produto, adic: string[]) => p.preco + gruposDe(l, p).reduce((s, g) => s + g.opcoes.filter(o => adic.includes(chaveOp(g, o.nome))).reduce((a, o) => a + o.preco, 0), 0);
export function erroOpcoes(l: Loja, p: Produto, adic: string[]): string {
  const gs = gruposDe(l, p), ok = new Set(gs.flatMap(g => g.opcoes.map(o => chaveOp(g, o.nome)))), fora = adic.find(a => !ok.has(a)); if (fora) return fora.replace(/^.*?: /, '') + ' não está disponível agora.'; if (new Set(adic).size !== adic.length) return 'Opção repetida.';
  for (const g of gs) { const n = adic.filter(a => a.startsWith(g.nome + ': ')).length; if (n < g.min) return 'Escolha ' + (g.min > 1 ? g.min + ' em ' : '') + g.nome + '.'; if (n > g.max) return 'São até ' + g.max + ' em ' + g.nome + '.'; } return '';
}
/** "Frutas: Banana", "Frutas: Uva" vira "Frutas: Banana, Uva". */
export const mostraAdic = (adic: string[]) => { const m = new Map<string, string[]>(); adic.forEach(a => { const i = a.indexOf(': '), g = a.slice(0, i); m.set(g, [...(m.get(g) || []), a.slice(i + 2)]); }); return [...m].map(x => x[0] + ': ' + x[1].join(', ')); };
/** O que falta fazer no pedido e de quem é a vez. É a mesma frase no início, na lista e no pedido. */
export function proximo(p: Pedido): { vez: 'loja' | 'cliente' | 'entregador' | ''; t: string; s: string; n: number; de: number } {
  const v = p.modo === 'vupt', de = v ? 6 : p.modo === 'propria' ? 4 : 3, c = p.corrida?.st, x = (vez: any, n: number, t: string, s = '') => ({ vez, n, de, t, s });
  if (p.status === 'aguardando_pix') return x('cliente', 1, 'O cliente está fazendo o Pix', 'Você ainda não precisa fazer nada.');
  if (p.status === 'aguardando_loja') return p.naoAchou ? x('cliente', 1, 'O cliente está conferindo o Pix') : x('loja', 1, 'Confira o Pix de ' + rs(p.total), 'Olhe na conta do seu banco. Caiu? Aceite o pedido.');
  if (p.status === 'preparo' && !v) return x('loja', 2, 'Prepare o pedido', 'Quando terminar, avise que está pronto.');
  if (p.status === 'pronto' && p.modo === 'retirada') return x('loja', 3, 'Entregue ao cliente no balcão', 'Peça o código de 4 números que aparece no app dele.');
  if (p.status === 'pronto' && p.modo === 'propria') return x('loja', 3, 'Mande seu entregador', 'Avise quando ele sair.');
  if (p.status === 'caminho' && !v) return x('loja', 4, 'Confirme quando entregar', 'O cliente também pode avisar que recebeu.');
  if (p.status === 'caminho') return x('entregador', 6, 'O entregador está levando', 'A coordenação ou o cliente confirma quando chegar.');
  if (v && !c) return x('loja', 2, 'Chame a moto', p.status === 'pronto' ? 'O pedido está pronto. É você quem chama.' : 'É você quem chama. Pode chamar enquanto prepara.');
  if (c === 'pedida') return x('entregador', 3, 'Procurando um entregador', 'Avisamos assim que alguém aceitar.');
  if (c === 'aceita') return x('loja', 4, 'Pague o frete de ' + rs(p.frete), 'Pix direto para o entregador. Ele só busca depois.');
  if (c === 'paga') return x('entregador', 4, 'O entregador está conferindo o frete');
  if (c === 'recebida') return p.status === 'pronto' ? x('loja', 5, 'Entregue o pedido ao entregador', 'Confirme quando ele pegar.') : x('loja', 5, 'Termine o preparo', 'O entregador já está vindo. Avise quando ficar pronto.');
  return x('', de, '');
}
export const somaItens = (i: Item[]) => i.reduce((s, x) => s + x.unit * x.qtd, 0);
/** Parte da loja no pedido. Na Entrega VUPT, o frete é do entregador. */
export const daLoja = (p: Pedido) => p.produtos - p.desconto + (p.modo === 'propria' ? p.frete : 0) - (p.devolucao?.quem === 'Loja' && p.status === 'concluido' ? p.devolucao.valor : 0);
/** O que entra no plano de porcentagem: produtos do pedido entregue, já com desconto e devolução. Frete e balcão ficam fora. */
export const contabil = (p: Pedido) => p.status !== 'concluido' ? 0 : Math.max(0, p.produtos - p.desconto - (p.devolucao?.quem === 'Loja' ? p.devolucao.valor : 0));
export const mes = (t: number, soma = 0) => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth() + soma, 1).getTime(); };
export const estoqueDe = (p: Produto, vid?: string): number => p.variacoes.length ? (vid ? p.variacoes.find(v => v.id === vid)?.estoque ?? 0 : p.variacoes.reduce((s, v) => s + v.estoque, 0)) : p.estoque ?? Infinity;
export const disponivel = (p: Produto) => p.ativo && estoqueDe(p) > 0;
export const estoqueBaixo = (p: Produto) => estoqueDe(p) !== Infinity && estoqueDe(p) <= p.minimo;
const minutos = (h: string) => { const [a, b] = h.split(':').map(Number); return a * 60 + b; };
/** Aberta de fato: loja liberada, sem castigo, ligada pelo dono e dentro do horário. */
export function situacao(l: Loja, agora: number): { aberta: boolean; texto: string } {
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
export function frete(s: Estado, l: Loja, modo: Modo, lugar?: string): number {
  if (modo === 'retirada') return 0;
  if (modo === 'propria') { exige(l.entrega.propria, 'Esta loja não faz entrega própria.'); return l.entrega.preco; }
  const g = s.lugares.find(x => x.id === lugar); exige(l.entrega.vupt, 'Esta loja não usa a Entrega VUPT.'); exige(g?.atende, 'A Entrega VUPT ainda não chega neste endereço.'); return g!.preco;
}
export function descontoCupom(s: Estado, loja: string, codigo: string, produtos: number, agora: number): number {
  if (!codigo) return 0; const c = s.cupons.find(x => x.loja === loja && x.codigo === codigo.trim().toUpperCase());
  exige(c && c.ativo, 'Este cupom não vale nesta loja.'); exige(c!.ate > agora, 'Este cupom já venceu.'); exige(c!.usos < c!.limite, 'Este cupom acabou.'); exige(produtos >= c!.minimo, 'Cupom para compras a partir de ' + rs(c!.minimo) + '.');
  return Math.min(produtos, c!.tipo === 'valor' ? c!.valor : pctDe(produtos, c!.valor));
}
export const rs = (c: number) => (c < 0 ? '− ' : '') + 'R$\u00a0' + (Math.abs(c) / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/* ---------- utilidades do estado ---------- */
const nid = (s: Estado) => s.ops ? crypto.randomUUID() : 'x' + (++s.seq).toString(36);
const L = (s: Estado, id: string) => { const l = s.lojas.find(x => x.id === id); exige(l, 'Loja não encontrada.'); return l!; };
const P = (s: Estado, id: string) => { const p = s.pedidos.find(x => x.id === id); exige(p, 'Pedido não encontrado.'); return p!; };
export const avisa = (s: Estado, para: string, titulo: string, texto: string, link: string, em: number) => { s.avisos.unshift({ id: nid(s), para, titulo, texto, link, em }); s.avisos.length = Math.min(s.avisos.length, 200); };
export const registra = (s: Estado, quem: string, oque: string, onde: string, em: number) => { s.registro.unshift({ em, quem, oque, onde }); s.registro.length = Math.min(s.registro.length, 300); };
function mexe(s: Estado, itens: Item[], sinal: 1 | -1) {
  for (const i of itens) { const p = s.produtos.find(x => x.id === i.pid); if (!p) continue; const v = p.variacoes.find(x => x.id === i.vid); if (v) v.estoque += sinal * i.qtd; else if (p.estoque !== null && !p.variacoes.length) p.estoque += sinal * i.qtd; }
}
function confere(s: Estado, itens: Item[]) {
  const q: Record<string, number> = {};
  for (const i of itens) { const p = s.produtos.find(x => x.id === i.pid); exige(p && p.ativo, i.nome + ' não está disponível.'); exige(!p!.variacoes.length || i.vid, 'Escolha a opção de ' + i.nome + '.'); const k = i.pid + (i.vid || ''); q[k] = (q[k] || 0) + i.qtd; exige(Number.isInteger(i.qtd) && i.qtd > 0, 'Quantidade inválida.'); exige(q[k] <= estoqueDe(p!, i.vid), 'Só restam ' + estoqueDe(p!, i.vid) + ' de ' + i.nome + '.'); }
}
const meiaNoite = (t: number) => { const d = new Date(t); d.setHours(24, 0, 0, 0); return d.getTime(); };
const vai = (p: Pedido, st: Status, t: number) => { p.status = st; p.t[st] = t; };

const itensS = (i: Item[], preco = false) => i.map(x => ({ pid: x.pid, vid: x.vid, qtd: x.qtd, adic: x.adic, obs: x.obs, ...(preco ? { unit: x.unit } : {}) }));

/* ---------- pedido ---------- */
export function criaPedido(s: Estado, a: { uid: string; nome: string; fone: string; loja: string; itens: Item[]; modo: Modo; endereco?: string; ref?: string; lugar?: string; geo?: string; cupom?: string; peloLink?: boolean; codigo: string }, t: number): Pedido {
  const l = L(s, a.loja); exige(situacao(l, t).aberta, 'A loja está fechada agora.'); exige(l.pix, 'Esta loja ainda não cadastrou a chave Pix.'); exige(a.itens.length, 'Seu carrinho está vazio.'); exige(a.nome.trim() && a.fone.trim(), 'Informe nome e celular.');
  const itens = a.itens.map(i => { const p = s.produtos.find(x => x.id === i.pid); exige(p && p.loja === a.loja, 'Cada pedido é de uma loja só.'); const e = erroOpcoes(l, p!, i.adic); exige(!e, p!.nome + ': ' + e); return { ...i, unit: unitario(l, p!, i.adic) }; });
  confere(s, itens); const produtos = somaItens(itens); exige(produtos >= l.entrega.minimo, 'O pedido mínimo desta loja é ' + rs(l.entrega.minimo) + '.');
  if (a.modo === 'retirada') exige(l.entrega.retirada, 'Esta loja não faz retirada.'); else exige(a.endereco, 'Escolha o endereço.');
  if (a.modo === 'vupt') exige(itens.every(i => s.produtos.find(p => p.id === i.pid)!.moto), 'Um dos produtos não cabe na moto. Escolha outra forma de receber.');
  const f = frete(s, l, a.modo, a.lugar), desconto = descontoCupom(s, a.loja, a.cupom || '', produtos, t);
  const p: Pedido = { id: nid(s), num: 4600 + s.pedidos.length, loja: a.loja, uid: a.uid, nome: a.nome, fone: a.fone, itens, produtos, desconto, cupom: desconto ? a.cupom!.trim().toUpperCase() : undefined, frete: f, total: produtos - desconto + f, modo: a.modo, endereco: a.endereco, ref: a.ref, lugar: a.lugar, geo: a.geo, status: 'aguardando_pix', t: { aguardando_pix: t }, prazo: t + s.config.pixMin * MIN, codigo: a.codigo, peloLink: a.peloLink };
  mexe(s, itens, -1); s.pedidos.unshift(p); nota(s, 'criar_pedido', { p_dados: { id: p.id, loja: p.loja, nome: p.nome, fone: p.fone, modo: p.modo, endereco: p.endereco, ref: p.ref, lugar: p.lugar, geo: p.geo, cupom: a.cupom, pelo_link: p.peloLink, itens: itensS(itens) } }); avisa(s, 'loja:' + p.loja, 'Pedido #' + p.num + ' chegou', 'O cliente está fazendo o Pix de ' + rs(p.total) + '.', '/g/pedido/' + p.id, t); return p;
}
/** O cliente avisa que pagou. O VUPT não vê o Pix: quem confere é a loja, na conta dela. */
export function informaPix(s: Estado, id: string, t: number) { acao(s, id, 'informar_pix');
  const p = P(s, id); exige(p.status === 'aguardando_pix' && p.prazo > t, 'O prazo deste Pix acabou.'); vai(p, 'aguardando_loja', t); p.prazo = t + s.config.aceitarMin * MIN;
  const c = s.cupons.find(x => x.loja === p.loja && x.codigo === p.cupom); if (c) c.usos++;
  avisa(s, 'loja:' + p.loja, 'Confira o Pix do #' + p.num, 'O cliente avisou que pagou ' + rs(p.total) + '. Responda em ' + s.config.aceitarMin + ' minutos.', '/g/pedido/' + p.id, t);
}
/** Um toque só: a loja confirma que o Pix caiu na conta dela e aceita o pedido. */
export function confirma(s: Estado, id: string, t: number) { acao(s, id, 'confirmar'); const p = P(s, id); exige(p.status === 'aguardando_loja' || p.status === 'aguardando_pix', 'Este pedido já foi respondido.'); exige(p.prazo > t, 'O tempo para responder acabou.'); if (!p.t.aguardando_loja) p.t.aguardando_loja = t; p.naoAchou = undefined; vai(p, 'preparo', t); avisa(s, p.uid, 'Pedido e pagamento confirmados', L(s, p.loja).nome + ' já está preparando.', '/pedido/' + p.id, t); }
/** A loja respondeu, mas não achou o Pix. O cliente confere uma vez; depois disso o pedido é cancelado, sem punir a loja. */
export function naoAchei(s: Estado, id: string, t: number) { acao(s, id, 'nao_achei');
  const p = P(s, id); exige(p.status === 'aguardando_loja' && !p.naoAchou, 'Este pedido já foi respondido.'); exige(p.prazo > t, 'O tempo para responder acabou.');
  if (p.insistiu) return semPix(s, p, t);
  p.naoAchou = t; p.prazo = t + s.config.aceitarMin * MIN; avisa(s, p.uid, 'A loja não achou seu Pix', 'Confira no seu banco e responda em ' + s.config.aceitarMin + ' minutos.', '/pedido/' + p.id, t);
}
export function insiste(s: Estado, id: string, t: number) { acao(s, id, 'insistir_pix'); const p = P(s, id); exige(p.status === 'aguardando_loja' && p.naoAchou && p.prazo > t, 'O prazo acabou.'); p.naoAchou = undefined; p.insistiu = true; p.prazo = t + s.config.aceitarMin * MIN; avisa(s, 'loja:' + p.loja, 'Confira de novo o Pix do #' + p.num, 'O cliente conferiu e diz que pagou.', '/g/pedido/' + p.id, t); }
const semPix = (s: Estado, p: Pedido, t: number) => { encerra(s, p, 'cancelado', 'A loja não achou o Pix', t, false); avisa(s, p.uid, 'Pedido #' + p.num + ' cancelado', 'A loja não achou o Pix.', '/pedido/' + p.id, t); };
/** Pagou e o pedido morreu mesmo assim: abre a devolução para a loja resolver, com a administração acompanhando. */
export function cobraDevolucao(s: Estado, id: string, t: number) { acao(s, id, 'cobrar_devolucao'); const p = P(s, id); exige(['pix_vencido', 'cancelado'].includes(p.status) && !p.devolucao, 'Este pedido já tem uma devolução.'); p.devolucao = { valor: p.total, motivo: 'O cliente diz que pagou', quem: 'Loja', em: t, status: 'pendente' }; avisa(s, 'loja:' + p.loja, 'Cliente diz que pagou o #' + p.num, 'Se o Pix caiu, devolva ' + rs(p.total) + '.', '/g/pedido/' + p.id, t); avisa(s, 'admin', 'Devolução em aberto no #' + p.num, 'O cliente diz que pagou.', '/a/devolucoes', t); }
/** Encerra sem entrega. Se o cliente pagou, a loja deve devolver direto a ele. */
function encerra(s: Estado, p: Pedido, st: Status, motivo: string, t: number, pago: boolean) {
  vai(p, st, t); p.motivo = motivo; mexe(s, p.itens, 1); const c = s.cupons.find(x => x.loja === p.loja && x.codigo === p.cupom); if (c && c.usos && p.t.aguardando_loja) c.usos--;
  if (pago) { p.devolucao = { valor: p.total, motivo, quem: 'Loja', em: t, status: 'pendente' }; avisa(s, 'loja:' + p.loja, 'Devolva ' + rs(p.total), 'Pedido #' + p.num + '. Faça a devolução no app do seu banco.', '/g/pedido/' + p.id, t); }
}
export function recusa(s: Estado, id: string, motivo: string, esgotados: string[], t: number) { acao(s, id, 'recusar', { motivo, esgotados });
  const p = P(s, id); exige(p.status === 'aguardando_loja' || p.status === 'aguardando_pix', 'Este pedido já foi respondido.'); encerra(s, p, 'recusado', motivo, t, !!p.t.aguardando_loja);
  for (const id of esgotados) { const x = s.produtos.find(q => q.id === id && q.loja === p.loja); if (x) x.ativo = false; }
  avisa(s, p.uid, 'A loja não aceitou o pedido', p.devolucao ? L(s, p.loja).nome + ' vai devolver ' + rs(p.total) + ' para você.' : 'Não faça o Pix deste pedido.', '/pedido/' + p.id, t);
}
function ignora(s: Estado, p: Pedido, t: number) {
  const l = L(s, p.loja); encerra(s, p, 'ignorado', 'A loja não respondeu a tempo', t, true);
  l.ignorados = l.ignorados.filter(x => x > t - s.config.ignoradosDias * DIA); l.ignorados.push(t);
  avisa(s, p.uid, 'A loja não respondeu', l.nome + ' deve devolver ' + rs(p.total) + ' para você.', '/pedido/' + p.id, t);
  if (l.ignorados.length >= 2) { l.bloqueada = true; registra(s, 'Sistema', 'Bloqueou a loja por 2 pedidos ignorados', l.nome, t); avisa(s, 'loja:' + l.id, 'Loja bloqueada', 'Foram 2 pedidos sem resposta. Peça a autorização da VUPT.', '/g', t); avisa(s, 'admin', l.nome + ' foi bloqueada', '2 pedidos ignorados.', '/a/loja/' + l.id, t); }
  else { l.fechadaAte = meiaNoite(t); registra(s, 'Sistema', 'Fechou a loja até amanhã', l.nome, t); avisa(s, 'loja:' + l.id, 'Sua loja fechou por hoje', 'O pedido #' + p.num + ' ficou sem resposta.', '/g', t); }
}
export function cancelaCliente(s: Estado, id: string, motivo: string, t: number) { acao(s, id, 'cancelar', { motivo }); const p = P(s, id); if (p.status === 'aguardando_pix') { encerra(s, p, 'cancelado', motivo, t, false); return; } exige(p.status === 'aguardando_loja', 'A loja já aceitou. Fale com ela ou abra uma reclamação.'); encerra(s, p, 'cancelado', motivo, t, !p.naoAchou); avisa(s, 'loja:' + p.loja, 'Pedido #' + p.num + ' cancelado', 'O cliente desistiu antes de você aceitar.', '/g/pedido/' + p.id, t); }
export function pronto(s: Estado, id: string, t: number) { acao(s, id, 'pronto'); const p = P(s, id); exige(p.status === 'preparo', 'Este pedido não está em preparo.'); vai(p, 'pronto', t); avisa(s, p.uid, p.modo === 'retirada' ? 'Pode retirar suas compras' : 'Seu pedido está pronto', L(s, p.loja).nome, '/pedido/' + p.id, t); }
export function saiu(s: Estado, id: string, t: number) { acao(s, id, 'saiu'); const p = P(s, id); exige(p.status === 'pronto' && p.modo !== 'retirada', 'O pedido ainda não está pronto para sair.'); if (p.modo === 'vupt') exige(p.corrida?.st === 'recebida', 'Falta o entregador confirmar que recebeu o frete.'); vai(p, 'caminho', t); avisa(s, p.uid, 'Seu pedido saiu para entrega', L(s, p.loja).nome, '/pedido/' + p.id, t); }

/* ---------- mototáxi: a loja paga o frete direto ao entregador ---------- */
const E = (s: Estado, id: string) => { const e = s.entregadores.find(x => x.id === id); exige(e, 'Entregador não encontrado.'); return e!; };
const avisaEnt = (s: Estado, ent: string | undefined, tt: string, tx: string, p: Pedido, t: number) => { for (const m of s.pessoas) if (m.papel === 'entregador' && (!ent || m.ent === ent)) avisa(s, m.id, tt, tx, '/t/corrida/' + p.id, t); };
export function pedeMoto(s: Estado, id: string, t: number) { acao(s, id, 'pedir_moto'); const p = P(s, id); exige(p.modo === 'vupt' && ['preparo', 'pronto'].includes(p.status), 'Este pedido não precisa de mototáxi agora.'); exige(!p.corrida, 'O mototáxi já foi solicitado.'); p.corrida = { st: 'pedida', em: t, recusas: [] }; const x = L(s, p.loja).nome + ' para ' + p.endereco + ', ' + rs(p.frete); avisa(s, 'entregas', 'Corrida #' + p.num, x, '/e/corrida/' + p.id, t); avisaEnt(s, undefined, 'Corrida nova', x, p, t); }
const corrida = (p: Pedido, st: Corrida['st'], msg: string) => { exige(p.corrida?.st === st && ['preparo', 'pronto'].includes(p.status), msg); return p.corrida!; };
/** `coord`: a coordenação escolheu, então a corrida ainda precisa ser mandada pelo WhatsApp. */
export function aceitaCorrida(s: Estado, id: string, ent: string, t: number, coord = false) { acao(s, id, 'aceitar_corrida', coord ? { entregador: ent } : {}); const p = P(s, id), c = corrida(p, 'pedida', 'Esta corrida já foi aceita.'), e = E(s, ent); exige(e.situacao === 'livre', 'Este entregador está de folga.'); exige(e.pix, 'Falta a chave Pix do entregador.'); c.st = 'aceita'; c.coord = coord || undefined; c.enviada = undefined; p.entregador = ent; avisa(s, 'loja:' + p.loja, e.nome + ' vai buscar o pedido', 'Pague ' + rs(p.frete) + ' no Pix dele.', '/g/pedido/' + p.id, t); avisaEnt(s, ent, 'Corrida #' + p.num + ' é sua', 'Espere o Pix da loja antes de buscar.', p, t); }
export function recusaCorrida(s: Estado, id: string, ent: string, t: number) { acao(s, id, 'recusar_corrida'); const p = P(s, id), c = corrida(p, 'pedida', 'Esta corrida já foi aceita.'); if (!c.recusas.includes(ent)) c.recusas.push(ent); if (s.entregadores.filter(e => e.situacao === 'livre').every(e => c.recusas.includes(e.id))) { avisa(s, 'loja:' + p.loja, 'Ninguém aceitou a corrida ainda', 'Pedido #' + p.num + '. A coordenação foi avisada.', '/g/pedido/' + p.id, t); avisa(s, 'entregas', 'Corrida #' + p.num + ' sem entregador', 'Todos recusaram.', '/e/corrida/' + p.id, t); } }
/** Só antes de a loja pagar: depois do Pix, a troca vira ocorrência. */
export function soltaCorrida(s: Estado, id: string, t: number) { acao(s, id, 'soltar_corrida'); const p = P(s, id), c = corrida(p, 'aceita', 'A loja já pagou o frete. Registre um problema.'); c.st = 'pedida'; c.naoCaiu = c.enviada = c.coord = undefined; if (p.entregador) c.recusas.push(p.entregador); p.entregador = undefined; avisa(s, 'loja:' + p.loja, 'O entregador desistiu', 'Estamos buscando outro. Não pague ainda.', '/g/pedido/' + p.id, t); }
export function pagouFrete(s: Estado, id: string, t: number) { acao(s, id, 'paguei_frete'); const p = P(s, id), c = corrida(p, 'aceita', 'Ainda não há entregador para pagar.'); c.st = 'paga'; c.naoCaiu = undefined; avisaEnt(s, p.entregador, 'A loja pagou o frete', 'Confira ' + rs(p.frete) + ' na sua conta e confirme.', p, t); avisa(s, 'entregas', 'Frete do #' + p.num + ' pago', 'Falta o entregador confirmar.', '/e/corrida/' + p.id, t); }
export function recebeuFrete(s: Estado, id: string, sim: boolean, t: number) { acao(s, id, 'recebi_frete', { sim }); const p = P(s, id), c = corrida(p, 'paga', 'A loja ainda não avisou o pagamento.'); if (sim) c.st = 'recebida'; else { c.st = 'aceita'; c.naoCaiu = true; } avisa(s, 'loja:' + p.loja, sim ? 'O entregador recebeu o frete' : 'O frete do #' + p.num + ' não caiu', sim ? 'Ele já pode buscar o pedido.' : 'Confira o Pix no seu banco.', '/g/pedido/' + p.id, t); }
/** O código só existe no balcão, onde o cliente está na frente da loja. Na entrega, confirma a coordenação, a loja (entrega própria), o entregador ou o cliente. */
export function conclui(s: Estado, id: string, codigo: string | null, t: number) { if (!s.ops?.some(o => o.args.p_acao === 'recebi')) acao(s, id, 'concluir', { codigo });
  const p = P(s, id); exige(p.status === (p.modo === 'retirada' ? 'pronto' : 'caminho'), 'Este pedido ainda não pode ser concluído.');
  if (p.modo === 'retirada') exige((codigo || '').trim() === p.codigo, 'Código errado. Peça os 4 números ao cliente.');
  vai(p, 'concluido', t);
  avisa(s, p.uid, 'Pedido entregue', 'Conte como foi.', '/pedido/' + p.id, t);
}
/** Quem comprou avisa que chegou. Vale como confirmação para todos. */
export function recebi(s: Estado, id: string, t: number) { acao(s, id, 'recebi'); const p = P(s, id); exige(p.status === 'caminho', 'Este pedido ainda não saiu para entrega.'); conclui(s, id, null, t); avisa(s, 'loja:' + p.loja, 'O cliente recebeu o #' + p.num, 'Pedido concluído.', '/g/pedido/' + id, t); if (p.modo === 'vupt') avisa(s, 'entregas', 'O cliente recebeu o #' + p.num, 'Corrida concluída.', '/e/corrida/' + id, t); }

/* ---------- mensagens prontas para o WhatsApp do entregador ---------- */
const mapa = (q: string) => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q);
const CIDADE = 'Campo Formoso, BA';
/** Abre o aplicativo de mapas do celular com a rota até o ponto. */
export const rotaFora = (geo: string) => 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(geo);
export const mapaDe = (s: Estado, p: Pedido) => mapa(p.geo || [p.endereco, p.lugar && p.lugar !== 'sede' ? s.lugares.find(x => x.id === p.lugar)?.nome : '', CIDADE].filter(Boolean).join(', '));
/** Tudo o que o entregador precisa saber, numa mensagem só. Ele não precisa ter o app. */
export function textoCorrida(s: Estado, id: string): string {
  const p = P(s, id), l = L(s, p.loja), g = s.lugares.find(x => x.id === p.lugar);
  return [`*Corrida VUPT, pedido #${p.num}*`, p.status === 'pronto' ? 'O pedido já está pronto.' : 'A loja ainda está preparando.', '', '*1. Buscar*', l.nome, l.endereco, (l.geo ? 'Local exato: ' + mapa(l.geo) : 'Mapa: ' + mapa(l.nome + ', ' + l.endereco + ', ' + CIDADE)), `Na loja, diga: pedido #${p.num}`, '', '*2. Levar*', p.endereco + ', ' + (g && g.id !== 'sede' ? g.nome : 'Campo Formoso'), ...(p.ref ? ['Referência: ' + p.ref] : []), (p.geo ? 'Local exato: ' : 'Mapa: ') + mapaDe(s, p), `Cliente: ${p.nome}, ${p.fone}`, '', '*O que vai na moto*', ...p.itens.map(i => `${i.qtd}x ${i.nome}${i.vnome ? ' (' + i.vnome + ')' : ''}`), '', `*Frete: ${rs(p.frete).replace('\u00a0', ' ')}*`, 'A loja paga no seu Pix antes de você buscar.', 'O pedido já está pago. Não cobre nada do cliente.', '', 'Quando entregar, responda aqui: ENTREGUE'].join('\n');
}
export const mandouCorrida = (s: Estado, id: string, t: number) => { acao(s, id, 'mandei_corrida'); const c = P(s, id).corrida; exige(c && c.st !== 'pedida', 'Escolha o entregador primeiro.'); c!.enviada = t; };
export function reclama(s: Estado, id: string, motivo: string, texto: string, valor: number, t: number) { acao(s, id, 'reclamar', { motivo, texto, valor });
  const p = P(s, id); exige(['caminho', 'concluido', 'preparo', 'pronto'].includes(p.status), 'Este pedido não aceita reclamação.'); exige(!p.reclamacao, 'Já existe uma reclamação neste pedido.'); exige(valor > 0 && valor <= p.total, 'Valor inválido.');
  p.reclamacao = { motivo, texto, valor, em: t, status: 'aberta' }; avisa(s, 'loja:' + p.loja, 'Reclamação no #' + p.num, motivo, '/g/pedido/' + p.id, t); avisa(s, 'admin', 'Reclamação no #' + p.num, motivo, '/a/pedido/' + p.id, t);
}
/** A administração decide se há devolução. Quem recebeu o dinheiro devolve: a loja ou, no frete, o entregador. */
export function decide(s: Estado, id: string, a: { devolver: number; responsavel: 'Loja' | 'Entregador'; quem: string }, t: number) { acao(s, id, 'decidir_reclamacao', { devolver: a.devolver, responsavel: a.responsavel });
  const p = P(s, id), r = p.reclamacao; exige(r?.status === 'aberta', 'Não há reclamação aberta.'); exige(a.devolver >= 0 && a.devolver <= (a.responsavel === 'Entregador' ? p.frete : p.total), a.responsavel === 'Entregador' ? 'O entregador só recebeu o frete.' : 'Valor inválido.');
  r!.status = 'resolvida'; r!.devolvido = a.devolver; r!.responsavel = a.responsavel; r!.decisao = a.devolver ? a.responsavel + ' deve devolver ' + rs(a.devolver) : 'Encerrada sem devolução';
  if (a.devolver) { p.devolucao = { valor: a.devolver, motivo: r!.motivo, quem: a.responsavel, em: t, status: 'pendente' }; if (p.fatura && a.responsavel === 'Loja') { const f = s.faturas.find(x => x.id === p.fatura); if (f?.plano === 'porcentagem') L(s, p.loja).credito += pctDe(Math.min(a.devolver, p.produtos - p.desconto), f.pct); } }
  registra(s, a.quem, r!.decisao!, 'Pedido #' + p.num, t); avisa(s, p.uid, 'Sua reclamação foi decidida', r!.decisao!, '/pedido/' + p.id, t); avisa(s, a.responsavel === 'Loja' || !a.devolver ? 'loja:' + p.loja : 'entregas', 'Reclamação do #' + p.num + ' encerrada', r!.decisao!, a.responsavel === 'Loja' || !a.devolver ? '/g/pedido/' + p.id : '/e/corrida/' + p.id, t);
}
export function devolveu(s: Estado, id: string, t: number) { acao(s, id, 'devolvi'); const p = P(s, id), d = p.devolucao; exige(d?.status === 'pendente', 'Não há devolução pendente.'); d!.status = 'feita'; d!.feitaEm = t; d!.naoCaiu = undefined; avisa(s, p.uid, 'Devolveram ' + rs(d!.valor), 'Confira na sua conta e confirme.', '/pedido/' + p.id, t); }
export function devolucaoCaiu(s: Estado, id: string, sim: boolean, t: number) { acao(s, id, 'devolucao_caiu', { sim }); const p = P(s, id), d = p.devolucao; exige(d?.status === 'feita', 'Ainda não avisaram a devolução.'); if (sim) { d!.status = 'confirmada'; return; } d!.status = 'pendente'; d!.naoCaiu = true; if (d!.quem === 'Loja') avisa(s, 'loja:' + p.loja, 'A devolução do #' + p.num + ' não caiu', 'Confira o Pix no seu banco.', '/g/pedido/' + p.id, t); avisa(s, 'admin', 'Devolução do #' + p.num + ' não caiu', d!.quem + ' avisou, mas o cliente não recebeu.', '/a/devolucoes', t); }

/* ---------- plano: a única cobrança do VUPT ---------- */
export const nomePlano = (p: Plano) => p === 'fixo' ? 'Fixo' : 'Porcentagem';
/** Prévia do mês aberto, com a mesma conta do fechamento. */
export function previa(s: Estado, l: Loja, de = l.apurado, ate = Infinity) {
  const ped = s.pedidos.filter(p => p.loja === l.id && p.status === 'concluido' && !p.fatura && p.t.concluido! < ate), base = ped.reduce((a, p) => a + contabil(p), 0);
  const cheio = l.plano === 'fixo' ? s.config.mensalidade : pctDe(base, s.config.pct), gratis = l.plano === 'fixo' && l.gratisAte > de, credito = l.plano === 'porcentagem' ? Math.min(l.credito, cheio) : 0;
  return { ped, base, gratis, credito, valor: gratis ? 0 : cheio - credito };
}
const vencimento = (s: Estado, ate: number) => { const d = new Date(ate); d.setDate(s.config.venceDia); d.setHours(9, 0, 0, 0); return d.getTime(); };
function fecha(s: Estado, l: Loja, t: number) {
  const ate = mes(l.apurado, 1), x = previa(s, l, l.apurado, ate), f: Fatura = { id: nid(s), loja: l.id, plano: l.plano, de: l.apurado, ate, base: x.base, pct: l.plano === 'porcentagem' ? s.config.pct : 0, credito: x.credito, valor: x.valor, vence: vencimento(s, ate), status: x.valor ? 'aberta' : 'isenta', pedidos: x.ped.length };
  x.ped.forEach(p => { p.fatura = f.id; }); l.credito -= x.credito; s.faturas.unshift(f); l.apurado = ate; if (l.planoNovo) { l.plano = l.planoNovo; l.planoNovo = undefined; }
  avisa(s, 'loja:' + l.id, f.valor ? 'Fatura de ' + rs(f.valor) : 'Nada a pagar este mês', f.valor ? 'A cobrança é automática no dia ' + s.config.venceDia + '.' : 'O mês fechou sem cobrança.', '/g/fatura/' + f.id, t);
}
export const atrasada = (s: Estado, f: Fatura, t: number) => ['aberta', 'recusada'].includes(f.status) && f.vence <= t;
function quita(s: Estado, f: Fatura, como: string, t: number) { f.status = 'paga'; f.pagaEm = t; f.como = como; const l = L(s, f.loja); if (l.pausaPor === 'fatura' && !s.faturas.some(x => x.loja === l.id && atrasada(s, x, t))) { l.status = 'ativa'; l.pausaPor = undefined; } avisa(s, 'loja:' + l.id, 'Plano pago', rs(f.valor) + ' por ' + como + '.', '/g/fatura/' + f.id, t); }
const FORMA: Record<Forma, string> = { cartao: 'cartão', pixauto: 'Pix Automático' };
export function pagaFatura(s: Estado, id: string, t: number) { const f = s.faturas.find(x => x.id === id)!; exige(f && ['aberta', 'recusada'].includes(f.status), 'Esta fatura já foi resolvida.'); quita(s, f, 'Pix avulso', t); }
/** Cadastrar ou trocar a forma já tenta de novo o que ficou atrasado. */
export function defineCobranca(s: Estado, loja: string, forma: Forma, t: number, recusa = false) { nota(s, 'escolher_cobranca', { p_loja: loja, p_forma: forma }); const l = L(s, loja); l.cobranca = { forma, recusa: recusa || undefined }; if (!recusa) for (const f of s.faturas) if (f.loja === loja && atrasada(s, f, t)) quita(s, f, FORMA[forma], t); }
/** A troca vale no próximo mês, para cada mês ter uma conta só. */
export function trocaPlano(s: Estado, loja: string, plano: Plano, quem: string, t: number) { nota(s, 'trocar_plano', { p_loja: loja, p_plano: plano }); const l = L(s, loja); l.planoNovo = plano === l.plano ? undefined : plano; registra(s, quem, l.planoNovo ? 'Mudou o plano para ' + nomePlano(plano) + ' no próximo mês' : 'Manteve o plano ' + nomePlano(plano), l.nome, t); }

/** Roda a cada segundo: vence Pix, pedidos sem resposta, fecha o mês e cobra o plano. Devolve true se mudou algo. */
export function relogio(s: Estado, t: number): boolean {
  let m = false;
  for (const p of s.pedidos) if (p.status === 'aguardando_loja' && !p.naoAchou && !p.lembrou && p.prazo > t && p.prazo - t < 5 * MIN) { p.lembrou = true; avisa(s, 'loja:' + p.loja, 'Faltam 5 minutos para responder o #' + p.num, 'Sem resposta, a loja fecha até amanhã.', '/g/pedido/' + p.id, t); m = true; }
  for (const p of [...s.pedidos].reverse()) { if (p.prazo > t) continue; if (p.status === 'aguardando_pix') { encerra(s, p, 'pix_vencido', 'O tempo para pagar acabou', p.prazo, false); m = true; } else if (p.status === 'aguardando_loja') { if (p.naoAchou) semPix(s, p, p.prazo); else ignora(s, p, p.prazo); m = true; } }
  for (const p of s.pedidos) if (p.status === 'caminho' && !p.cobrou && p.t.caminho! + 2 * HORA <= t) { p.cobrou = true; m = true; avisa(s, p.uid, 'Seu pedido chegou?', 'Abra o pedido e avise que recebeu.', '/pedido/' + p.id, t); avisa(s, p.modo === 'vupt' ? 'entregas' : 'loja:' + p.loja, 'O #' + p.num + ' já foi entregue?', 'Saiu há mais de 2 horas e ninguém confirmou.', (p.modo === 'vupt' ? '/e/corrida/' : '/g/pedido/') + p.id, t); }
  for (const l of s.lojas) {
    if (l.fechadaAte && l.fechadaAte <= t) { l.fechadaAte = 0; m = true; }
    while (mes(l.apurado, 1) <= t) { fecha(s, l, mes(l.apurado, 1)); m = true; }
  }
  for (const f of [...s.faturas].reverse()) if (f.status === 'aberta' && f.vence <= t) { const l = L(s, f.loja), c = l.cobranca; if (c.forma && !c.recusa) quita(s, f, FORMA[c.forma], f.vence); else { f.status = 'recusada'; avisa(s, 'loja:' + l.id, c.forma ? 'A cobrança do plano foi recusada' : 'Falta cadastrar a cobrança', 'Regularize ' + rs(f.valor) + ' em até ' + s.config.tolerancia + ' dias.', '/g/plano', f.vence); avisa(s, 'admin', l.nome + ' com plano em atraso', rs(f.valor), '/a/planos', f.vence); } m = true; }
  for (const f of s.faturas) if (f.status === 'recusada' && f.vence + s.config.tolerancia * DIA <= t) { const l = L(s, f.loja); if (l.status === 'ativa') { l.status = 'pausada'; l.pausaPor = 'fatura'; avisa(s, 'loja:' + l.id, 'Loja fora do ar', 'O plano está atrasado.', '/g', t); m = true; } }
  return m;
}
export function autoriza(s: Estado, loja: string, quem: string, t: number) { nota(s, 'admin_loja', { p_loja: loja, p_acao: 'autorizar' }); const l = L(s, loja); exige(l.bloqueada, 'A loja não está bloqueada.'); l.bloqueada = false; l.motivoBloqueio = undefined; l.ignorados = []; l.fechadaAte = 0; l.apelo = undefined; registra(s, quem, 'Autorizou a reabertura', l.nome, t); avisa(s, 'loja:' + l.id, 'Loja liberada', 'Você já pode receber pedidos.', '/g', t); }

/** Quebrou a regra: sai do ar até a VUPT autorizar. Pedidos em andamento seguem. */
export function bloqueia(s: Estado, loja: string, motivo: string, quem: string, t: number) { nota(s, 'admin_loja', { p_loja: loja, p_acao: 'bloquear', p_motivo: motivo }); const l = L(s, loja); exige(!l.bloqueada, 'A loja já está bloqueada.'); exige(motivo.trim(), 'Diga o motivo.'); l.bloqueada = true; l.motivoBloqueio = motivo.trim(); registra(s, quem, 'Bloqueou a loja: ' + motivo.trim(), l.nome, t); avisa(s, 'loja:' + l.id, 'Loja bloqueada', motivo.trim(), '/g', t); }
/** Cadastro completo entra no ar na hora, sem ninguém aprovar. */
export function faltaCadastro(c: { nome: string; doc: boolean; fone: string; endereco: string; pix: boolean; cobranca: boolean; aceite: boolean }): string[] { return ([[c.nome.trim().length > 2, 'Nome da loja'], [c.doc, 'CPF ou CNPJ'], [c.fone.replace(/\D/g, '').length >= 10, 'WhatsApp'], [c.endereco.trim().length > 3, 'Endereço'], [c.pix, 'Chave Pix'], [c.cobranca, 'Cartão ou Pix Automático'], [c.aceite, 'Aceite das regras']] as [boolean, string][]).filter(x => !x[0]).map(x => x[1]); }
export function abreLoja(s: Estado, l: Loja, uid: string, t: number) { exige(!s.lojas.some(x => x.id === l.id), 'Este endereço já existe.'); if (s.ops) { l.grupos = l.grupos.map(g => ({ ...g, id: crypto.randomUUID() })); nota(s, 'criar_loja', { p_dados: { id: l.id, nome: l.nome, cat: l.cat, arte: l.arte, c1: l.c1, c2: l.c2, doc: l.doc, fone: l.fone, endereco: l.endereco, pix: l.pix, titular: l.titular, plano: l.plano, cobranca_forma: l.cobranca.forma, aceite: true, horario: l.horario, pagina: l.link, predio: l.m3, previsao: l.entrega.previsao, entrega_vupt: l.entrega.vupt, entrega_propria: l.entrega.propria, retirada: l.entrega.retirada, entrega_preco: l.entrega.preco, grupos: l.grupos } }); }
  l.status = 'ativa'; l.aberta = false; l.montagem = 0; l.desde = t; l.apurado = mes(t); const g = new Date(t); g.setMonth(g.getMonth() + s.config.mesesGratis); l.gratisAte = g.getTime(); s.lojas.push(l); const y = s.pessoas.find(p => p.id === uid); exige(y, 'Entre na sua conta.'); y!.loja = l.id; y!.papel = 'dono'; registra(s, 'Sistema', 'Aprovou o cadastro automaticamente', l.nome, t); avisa(s, 'admin', l.nome + ' entrou no VUPT', 'Cadastro completo, aprovado na hora.', '/a/loja/' + l.id, t); avisa(s, 'loja:' + l.id, 'Sua loja está aprovada', 'Cadastre os produtos e abra a loja.', '/g', t); }

/* ---------- vitrine do dia ---------- */
export const noAr = (s: Estado, t: number, loja?: string) => s.vitrines.filter(v => v.em + DIA > t && (!loja || v.loja === loja) && s.lojas.some(l => l.id === v.loja && l.status === 'ativa' && !l.bloqueada));
export function publica(s: Estado, v: Omit<Vitrine, 'id' | 'em' | 'vistas' | 'toques'>, t: number) { exige(v.foto || v.arte || v.texto, 'Coloque uma foto, um texto ou um produto.'); if (v.pid) exige(s.produtos.some(p => p.id === v.pid && p.loja === v.loja), 'Marque um produto da sua loja.'); exige(noAr(s, t, v.loja).length < 10, 'São até 10 publicações por dia.'); s.vitrines = s.vitrines.filter(x => x.em + 7 * DIA > t); s.vitrines.forEach(x => { if (x.em + DIA < t) x.foto = undefined; }); const id = nid(s); nota(s, 'publicar_vitrine', { p_loja: v.loja, p_dados: { id, foto: v.foto, arte: v.arte, fundo: v.fundo, texto: v.texto, tx: v.tx, produto: v.pid } }); s.vitrines.unshift({ ...v, id, em: t, vistas: 0, toques: 0 }); }

/* ---------- entregas ---------- */
/** Entrega que não deu certo: volta para a mesa do coordenador e da administração. */
export function ocorre(s: Estado, id: string, motivo: string, texto: string, t: number) { acao(s, id, 'ocorrencia', { motivo, texto }); const p = P(s, id); exige(p.modo === 'vupt', 'Só entregas VUPT têm ocorrência.'); exige(!s.ocorrencias.some(o => o.pedido === id && o.status === 'aberta'), 'Já existe uma ocorrência aberta.'); s.ocorrencias.unshift({ id: nid(s), pedido: id, motivo, texto, em: t, status: 'aberta' }); avisa(s, 'admin', 'Ocorrência no #' + p.num, motivo, '/a/ocorrencias', t); avisa(s, 'loja:' + p.loja, 'Problema na entrega do #' + p.num, motivo, '/g/pedido/' + id, t); }
export function resolve(s: Estado, id: string, decisao: string, quem: string, t: number) { const o = s.ocorrencias.find(x => x.id === id); exige(o?.status === 'aberta', 'Esta ocorrência já foi resolvida.'); exige(decisao.trim(), 'Escreva a decisão.'); acao(s, o!.pedido, 'resolver_ocorrencia', { decisao: decisao.trim() }); o!.status = 'resolvida'; o!.decisao = decisao.trim(); registra(s, quem, 'Resolveu ocorrência: ' + decisao.trim(), 'Pedido #' + P(s, o!.pedido).num, t); avisa(s, 'entregas', 'Ocorrência resolvida', decisao.trim(), '/e/ocorrencias', t); }

/* ---------- balcão ---------- */
export function vende(s: Estado, a: { loja: string; itens: Item[]; desconto: number; pag: string; por: string; cliente?: string }, t: number): Venda {
  exige(a.itens.length, 'Coloque um produto na venda.'); confere(s, a.itens); const bruto = somaItens(a.itens); exige(a.desconto >= 0 && a.desconto <= bruto, 'Desconto maior que a venda.');
  const v: Venda = { id: nid(s), num: 800 + s.vendas.length, loja: a.loja, itens: a.itens, bruto, desconto: a.desconto, total: bruto - a.desconto, pag: a.pag, por: a.por, cliente: a.cliente, em: t }; mexe(s, a.itens, -1); s.vendas.unshift(v); nota(s, 'vender', { p_loja: a.loja, p_dados: { id: v.id, itens: itensS(a.itens, true), desconto: a.desconto, pag: a.pag, cliente: a.cliente } }); return v;
}
export function cancelaVenda(s: Estado, id: string, motivo: string, por: string, direto: boolean, t: number) { nota(s, 'cancelar_venda', { p_venda: id, p_motivo: motivo }); const v = s.vendas.find(x => x.id === id)!; exige(v && (!v.cancel || v.cancel.status === 'negado'), 'Esta venda já tem um cancelamento.'); exige(motivo.trim(), 'Diga o motivo.'); v.cancel = { motivo, por, status: direto ? 'aprovado' : 'pedido' }; if (direto) mexe(s, v.itens, 1); else avisa(s, 'loja:' + v.loja, por + ' pediu para cancelar uma venda', '#' + v.num + ', ' + rs(v.total), '/g/venda/' + v.id, t); }
export function decideVenda(s: Estado, id: string, sim: boolean) { nota(s, 'decidir_venda', { p_venda: id, p_sim: sim }); const v = s.vendas.find(x => x.id === id)!; exige(v?.cancel?.status === 'pedido', 'Não há pedido de cancelamento.'); v.cancel!.status = sim ? 'aprovado' : 'negado'; if (sim) mexe(s, v.itens, 1); }

/* ---------- quem pode o quê ---------- */
export const PERMISSOES = [['pedidos', 'Atender pedidos'], ['vender', 'Vender no balcão'], ['desconto', 'Dar desconto'], ['cancelar', 'Cancelar venda sem pedir'], ['produtos', 'Mudar produtos'], ['financeiro', 'Ver financeiro'], ['loja', 'Mudar a loja'], ['equipe', 'Mudar a equipe']];
export const pode = (m: Membro | null | undefined, o: string) => !!m && m.ativo && (m.papel === 'admin' || m.papel === 'dono' ? true : o === 'plano' ? false : m.papel === 'gerente' ? true : m.pode.includes(o));
export const vaiPara = (m: Membro): string => m.papel === 'coordenador' ? '/e' : m.papel === 'entregador' ? '/t' : ['admin', 'atendimento', 'financeiro'].includes(m.papel) ? '/a' : m.loja ? '/g' : '/';
