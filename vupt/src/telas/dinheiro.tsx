/** Pix direto entre as pessoas. O VUPT mostra o código e acompanha; nunca recebe nem confere. */
import { useEstado, faz, recado, dataHora } from '../estado';
import * as U from '../ui';
import * as N from '../nucleo';
import { gerarPayloadPix } from '../pix/brcode';
const { H, P, Card, Btn, Aviso, KV } = U, rs = N.rs;
/** Chaves de exemplo não viram Pix de verdade, para ninguém pagar um desconhecido. */
export const deExemplo = (chave: string) => /@exemplo\.com$/i.test(chave);
export function codigoPix(chave: string, valor: number, nome: string, desc = '') { if (!chave || valor <= 0) return ''; if (deExemplo(chave)) return 'VUPT, demonstração. ' + desc + ', ' + rs(valor) + '. Este código não cobra nada.'; try { return gerarPayloadPix({ chave, valor: valor / 100, nomeRecebedor: nome, cidade: 'CAMPO FORMOSO', descricao: desc }); } catch { return ''; } }
export function PixDireto({ chave, nome, valor, desc, para }: { chave: string; nome: string; valor: number; desc: string; para: string }) {
  const c = codigoPix(chave, valor, nome, desc); if (!c) return <Aviso k="wa" t="Falta a chave Pix">{para} precisa cadastrar a chave antes.</Aviso>;
  return <div className="roxao centro"><span>Pix para {para}</span><H s={42}>{rs(valor)}</H><U.QR t={c} s={210} /><Btn i="copy" on={() => U.copia(c, recado)}>Copiar código Pix</Btn><small>Em nome de {nome}, chave {chave}</small>{deExemplo(chave) ? <b>Loja de exemplo: este código não cobra nada.</b> : <b>Este é um Pix de verdade. O dinheiro vai para a chave acima.</b>}</div>;
}
export function Devolve({ p, quem }: { p: N.Pedido; quem: 'cliente' | 'Loja' | 'Entregador' | 'admin' }) {
  const d = p.devolucao; useEstado(); if (!d) return null; const st = d.status === 'confirmada' ? <U.Pill k="ok">Recebida</U.Pill> : d.status === 'feita' ? <U.Pill k="lil">Falta o cliente confirmar</U.Pill> : <U.Pill k="wa">Pendente</U.Pill>, de = d.quem === 'Loja' ? 'A loja' : 'O entregador';
  return <Card t={'Devolução de ' + rs(d.valor)} mais={st}><P>{d.motivo}. {quem === 'cliente' ? de + ' recebeu seu Pix e deve devolver direto a você.' : quem === 'admin' ? de + ' recebeu o Pix e deve devolver direto ao cliente.' : ''}</P>
    {d.naoCaiu && d.status === 'pendente' && <Aviso k="ba" t="O cliente avisou que não caiu" />}
    {quem === d.quem && d.status === 'pendente' && <><P>Abra o Pix recebido no app do seu banco e use a opção de devolver. Se você não recebeu este Pix, fale com o cliente antes.</P><Btn on={() => faz((s, t) => N.devolveu(s, p.id, t), 'Cliente avisado')}>Já devolvi {rs(d.valor)}</Btn></>}
    {quem === 'cliente' && d.status === 'feita' && <><P>{de} avisou que devolveu {dataHora(d.feitaEm!)}. Confira na sua conta.</P><Btn on={() => faz((s, t) => N.devolucaoCaiu(s, p.id, true, t), 'Devolução confirmada')}>Recebi</Btn><Btn k="claro" on={() => faz((s, t) => N.devolucaoCaiu(s, p.id, false, t), 'Avisamos a equipe VUPT')}>Ainda não caiu</Btn></>}
    {quem === 'admin' && <KV l={[['Quem devolve', d.quem], ['Aberta', dataHora(d.em)], ...(d.feitaEm ? [['Avisou que fez', dataHora(d.feitaEm)] as [string, string]] : [])]} />}</Card>;
}
