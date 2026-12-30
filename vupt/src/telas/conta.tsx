/** Conta de verdade: entrar, criar, trocar a senha, aceitar convite e resolver o que ficou na fila. Só aparece com o servidor ligado. */
import { useState, type ReactNode } from 'react';
import { useEstado, eu, estado, conta, pergunta, recado, situacaoNuvem, resolvePendente, descartaPendente, sincronizaJa, dataHora } from '../estado';
import { ir, busca as qs } from '../rota';
import { Consumidor } from '../moldura';
import * as U from '../ui';
import * as N from '../nucleo';
const { P, Card, Btn, Campo, Aviso, Lin, Seg, Janela, Vazio } = U;
const Senha = ({ r = 'Senha', v, on, novo }: { r?: string; v: string; on: (v: string) => void; novo?: boolean }) => <label className="campo"><span>{r}</span><div className="cx"><input type="password" value={v} onChange={e => on(e.target.value)} autoComplete={novo ? 'new-password' : 'current-password'} minLength={8} required /></div></label>;
/** Só caminho do próprio app: um link de fora não escolhe para onde a pessoa vai depois de entrar. */
const destino = () => { const p = qs().get('para') || ''; return /^\/(?![/\\])/.test(p) ? p : ''; };
export function Conta() {
  const s = useEstado(), m = eu(s), [modo, sm] = useState<'entrar' | 'criar' | 'esqueci'>('entrar'), [f, sf] = U.useCampo({ nome: '', fone: '', email: '', senha: '' }), [esp, se] = useState(false), [conf, sc] = useState(false), mail = /^\S+@\S+\.\S+$/.test(f.email.trim());
  const segue = () => { const y = eu(estado()); if (y) ir(destino() || N.vaiPara(y), true); };
  const vai = async () => { if (esp) return; se(true); try {
    if (modo === 'entrar') { if (await conta.entrar(f.email, f.senha)) segue(); } else if (modo === 'esqueci') { if (await conta.esqueci(f.email)) { recado('Se este e-mail tem conta, o link chega em instantes.'); sm('entrar'); } }
    else { const r = await conta.criar(f); if (r === 'entrou') segue(); else if (r) sc(true); } } finally { se(false); } };
  if (m) return <Consumidor t="Você já entrou" sub={m.nome} de="/"><Btn auto on={segue}>Continuar</Btn></Consumidor>;
  if (conf) return <Consumidor t="Confirme seu e-mail" de="/"><Card><P>Mandamos um link para <b>{f.email.trim()}</b>. Abra o link e volte para entrar.</P><P className="mut">Não chegou? Olhe no spam. A mensagem pode vir em inglês.</P><Btn on={() => { sc(false); sm('entrar'); }}>Já confirmei</Btn><Btn k="claro" on={async () => { if (await conta.reenviar(f.email)) recado('Enviado de novo. Só vale um pedido por minuto.'); }}>Enviar de novo</Btn></Card></Consumidor>;
  const off = esp || !mail || (modo !== 'esqueci' && f.senha.length < 8) || (modo === 'criar' && (f.nome.trim().length < 3 || f.fone.replace(/\D/g, '').length < 10));
  return <Consumidor t={modo === 'criar' ? 'Criar conta' : modo === 'esqueci' ? 'Trocar a senha' : 'Entrar'} de="/"><form className="card" style={{ maxWidth: 460 }} onSubmit={e => { e.preventDefault(); if (!off) vai(); }}>
    {modo !== 'esqueci' && <Seg op={[['entrar', 'Já tenho conta'], ['criar', 'Criar conta']]} v={modo} on={x => sm(x as any)} />}
    {modo === 'criar' && <><Campo r="Nome" v={f.nome} on={nome => sf({ nome })} max={80} /><Campo r="Celular com DDD" v={f.fone} on={fone => sf({ fone })} tipo="tel" i="phone" ph="(74) 90000-0000" /></>}
    <Campo r="E-mail" v={f.email} on={email => sf({ email })} tipo="email" />{modo !== 'esqueci' && <Senha v={f.senha} on={senha => sf({ senha })} novo={modo === 'criar'} />}{modo === 'criar' && <small>Pelo menos 8 letras ou números. A mesma conta serve para comprar e vender.</small>}{modo === 'esqueci' && <P className="mut">Mandamos um link para você criar outra senha.</P>}
    <Btn tipo="submit" off={off}>{esp ? 'Um instante…' : modo === 'criar' ? 'Criar conta' : modo === 'esqueci' ? 'Enviar link' : 'Entrar'}</Btn>{modo === 'entrar' ? <Btn k="claro" on={() => sm('esqueci')}>Esqueci a senha</Btn> : modo === 'esqueci' && <Btn k="claro" on={() => sm('entrar')}>Voltar</Btn>}</form></Consumidor>;
}
export function NovaSenha() {
  const t = qs().get('token') || '', [a, sa] = useState(''), [b, sb] = useState(''), [esp, se] = useState(false);
  if (!t) return <Consumidor t="Link inválido" de="/entrar"><Vazio i="lock" t="Peça outro link" b={<Btn to="/entrar">Voltar</Btn>}>Este endereço só funciona pelo link do e-mail.</Vazio></Consumidor>;
  return <Consumidor t="Criar outra senha" de="/entrar"><form className="card" style={{ maxWidth: 460 }} onSubmit={async e => { e.preventDefault(); if (esp || a.length < 8 || a !== b) return; se(true); if (await conta.novaSenha(t, a)) { recado('Senha trocada. Agora é só entrar.'); ir('/entrar', true); } se(false); }}><Senha r="Senha nova" v={a} on={sa} novo /><Senha r="Repita a senha" v={b} on={sb} novo />{b && a !== b && <small>As senhas estão diferentes.</small>}<Btn tipo="submit" off={esp || a.length < 8 || a !== b}>Salvar senha</Btn></form></Consumidor>;
}
export function Convite() {
  const m = eu(useEstado()), c = qs().get('c') || '', [esp, se] = useState(false);
  if (!m) return <Consumidor t="Você foi convidado" de="/"><Card><P>Entre ou crie sua conta para aceitar o convite.</P><Btn to={'/entrar?para=' + encodeURIComponent('/convite?c=' + c)}>Entrar ou criar conta</Btn></Card></Consumidor>;
  return <Consumidor t="Você foi convidado" de="/"><Card><P>Aceitar com a conta de <b>{m.nome}</b>?</P><Btn off={!c || esp} on={async () => { se(true); const r = await pergunta('aceitar_convite', { p_codigo: c }); se(false); if (r) { recado('Convite aceito'); const y = eu(estado()); ir(y ? N.vaiPara(y) : '/', true); } }}>Aceitar convite</Btn></Card></Consumidor>;
}
export interface Pedido { papel: string; nome: string; onde: string; fone?: string; loja?: string; pode?: string[]; ent?: string }
/** Cria o convite e mostra o link para mandar. O link vale uma vez e por 48 horas. */
export function useConvite(): [ReactNode, (p: Pedido) => void] {
  const [l, sl] = useState<{ link: string; p: Pedido } | null>(null), txt = l ? `Oi, ${l.p.nome.split(' ')[0]}! Este é seu convite para ${l.p.onde}. Abra o link e entre com a sua conta: ${l.link}` : '';
  return [l && <Janela t="Convite criado" fecha={() => sl(null)}><P>Mande este link para {l.p.nome}. Ele vale uma vez, por 48 horas.</P>{l.p.fone && <U.Fora href={U.zap(l.p.fone, txt)} i="chat">Enviar no WhatsApp</U.Fora>}<Btn k="claro" i="copy" on={() => U.copia(txt, recado)}>Copiar convite</Btn></Janela>,
    async p => { const c = await pergunta('convidar', { p_loja: p.loja ?? null, p_papel: p.papel, p_nome: p.nome, p_pode: p.pode || [], p_entregador: p.ent ?? null }); if (typeof c === 'string') sl({ link: location.origin + '/convite?c=' + c, p }); }];
}
const NOME: Record<string, string> = { vender: 'Venda no balcão', salvar_produto: 'Produto', mudar_estoque: 'Estoque', gravar: 'Cadastro' };
export function Pendencias() {
  const s = useEstado(), { fila, semRede } = situacaoNuvem(), [ap, sa] = useState(''), prod = (id: string) => s.produtos.find(p => p.id === id)?.nome || 'produto';
  const oque = (o: typeof fila[0]) => { const d = o.args.p_dados; return o.fn === 'vender' ? N.rs(d.itens.reduce((a: number, i: any) => a + i.unit * i.qtd, 0) - (d.desconto || 0)) + ' em ' + d.pag : o.fn === 'salvar_produto' ? (d.nome || prod(d.id)) + (d.preco !== undefined ? ', ' + N.rs(d.preco) : '') : o.fn === 'mudar_estoque' ? prod(o.args.p_produto) + ', ' + (o.args.p_quanto > 0 ? '+' : '') + o.args.p_quanto : 'Dados deste aparelho'; };
  return <Consumidor t="Por enviar" sub={semRede ? 'Sem internet agora' : undefined} de={s.pessoas.find(p => p.id === s.eu)?.loja ? '/g' : '/'}>{!fila.length && <Vazio i="check" t="Tudo enviado">Nada parado neste aparelho.</Vazio>}
    {fila.map(o => <Card key={o.id} t={(NOME[o.fn] || 'Mudança') + ': ' + oque(o)}><small>Feito {dataHora(o.criada)}</small>{o.estado === 'espera' ? <P className="mut">Vai sozinho quando a internet voltar.</P> : o.estado === 'conflito' ? <><Aviso k="wa" t="Alguém mudou este produto em outro aparelho">{'Lá está: ' + o.atual?.nome + ', ' + N.rs(o.atual?.preco || 0) + '. Aqui você mudou: ' + Object.keys(o.args.p_dados).filter(k => k !== 'id').map(k => ({ nome: 'nome', preco: 'preço', descricao: 'descrição', foto: 'foto', ativo: 'à venda', cat: 'categoria' } as any)[k] || k).join(', ') + '.'}</Aviso><Lin><Btn on={() => resolvePendente(o.id, true)}>Usar a minha</Btn><Btn k="claro" on={() => resolvePendente(o.id, false)}>Deixar a de lá</Btn></Lin></> : <><Aviso k="ba" t="O servidor não aceitou">{o.erro}</Aviso><Lin><Btn k="claro" on={() => resolvePendente(o.id, true)}>Tentar de novo</Btn>{ap === o.id ? <Btn k="perigo" on={() => { descartaPendente(o.id); sa(''); }}>Sim, descartar</Btn> : <Btn k="claro" on={() => sa(o.id)}>Descartar</Btn>}</Lin></>}</Card>)}
    {fila.some(o => o.estado === 'espera') && <Btn auto k="claro" on={() => sincronizaJa()}>Tentar enviar agora</Btn>}</Consumidor>;
}
