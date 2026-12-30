import { lazy, Suspense, useEffect, type ReactNode } from 'react';
import { useCaminho, casa } from './rota';
import { useEstado, eu, minhaLoja, possoEu, NUVEM, situacaoNuvem } from './estado';
import { Recado, Painel, Consumidor } from './moldura';
import { Vazio, Btn } from './ui';
import * as C from './telas/consumidor';
import * as S from './telas/acesso';
import * as X from './telas/conta';
import * as G from './telas/gestao';
import * as Q from './telas/equipe';
import * as D from './telas/plano';
import * as T from './telas/entregador';
import * as K from './telas/comecar';
import * as R from './telas/produto';
import * as W from './telas/site';
import * as V from './telas/vitrine';
import * as P from './telas/postar';
import { Link } from './telas/link';
const Cidade = lazy(() => import('./telas/cidade'));
type R = [string, (p: Record<string, string>) => ReactNode, string?];
const ROTAS: R[] = [
  ['/', () => <C.Inicio />], ['/busca', () => <C.Buscar />], ['/c/:cat', p => <C.Buscar key={p.cat} cat={p.cat} />], ['/loja/:id', p => <C.LojaP key={p.id} id={p.id} />], ['/loja/:id/info', p => <C.LojaInfo id={p.id} />], ['/produto/:id', p => <C.ProdutoP key={p.id} id={p.id} />], ['/carrinho', () => <C.Carrinho />], ['/finalizar', () => <C.Finalizar />], ['/pagar/:id', p => <C.Pagar id={p.id} />], ['/pedidos', () => <C.Pedidos />], ['/pedido/:id', p => <C.PedidoP key={p.id} id={p.id} />], ['/pedido/:id/ajuda', p => <C.Reclamar id={p.id} />], ['/enderecos', () => <C.Enderecos />], ['/favoritos', () => <C.Favoritos />], ['/cupons', () => <C.Cupons />], ['/avisos', () => <C.Avisos />], ['/perfil', () => <C.Perfil />], ['/dados', () => <C.Dados />], ['/ajuda', () => <C.Ajuda />],
  ['/entrar', () => NUVEM ? <X.Conta /> : <S.Entrar />], ['/demo', () => NUVEM ? <C.NaoAchei /> : <S.Demo />], ['/nova-senha', () => NUVEM ? <X.NovaSenha /> : <C.NaoAchei />], ['/convite', () => NUVEM ? <X.Convite /> : <C.NaoAchei />], ['/pendencias', () => NUVEM ? <X.Pendencias /> : <C.NaoAchei />], ['/parceiro', () => <K.Parceiro />], ['/lojistas', () => <S.Lojistas />], ['/termos', () => <S.Termos />], ['/privacidade', () => <S.Termos />], ['/l/:id', p => <Link key={p.id} id={p.id} />], ['/cidade', () => <Suspense fallback={<div className="espera">Abrindo a cidade…</div>}><Cidade /></Suspense>],
  ['/g', () => <G.GInicio />], ['/g/pedidos', () => <G.GPedidos />, 'pedidos'], ['/g/pedido/:id', p => <G.GPedido key={p.id} id={p.id} />, 'pedidos'], ['/g/vender', () => <G.GVender />, 'vender'], ['/g/vendas', () => <G.GVendas />, 'vender'], ['/g/venda/:id', p => <G.GVenda key={p.id} id={p.id} />, 'vender'], ['/g/produtos', () => <G.GProdutos />], ['/g/produto/:id', p => <R.GProduto key={p.id} id={p.id} />, 'produtos'], ['/g/opcoes', () => <R.GOpcoes />, 'produtos'], ['/g/comecar', () => <K.Comecar />, 'loja'], ['/g/estoque', () => <G.GEstoque />, 'produtos'], ['/g/financeiro', () => <G.GFinanceiro />, 'financeiro'], ['/g/plano', () => <D.GPlano />, 'financeiro'], ['/g/fatura/:id', p => <D.GFatura id={p.id} />, 'financeiro'], ['/g/vitrine', () => <V.GVitrine />, 'loja'], ['/g/postar', () => <P.Postar />, 'loja'], ['/g/relatorios', () => <G.GRelatorios />, 'financeiro'], ['/g/clientes', () => <G.GClientes />, 'financeiro'], ['/g/promocoes', () => <G.GPromocoes />, 'loja'], ['/g/avaliacoes', () => <G.GAvaliacoes />], ['/g/loja', () => <G.GLoja />, 'loja'], ['/g/dados', () => <G.GDados />, 'loja'], ['/g/horario', () => <G.GHorario />, 'loja'], ['/g/entrega', () => <G.GEntrega />, 'loja'], ['/g/personalizar', () => <W.GPersonalizar />, 'loja'], ['/g/local', () => <G.GLocal />, 'loja'], ['/g/loja3d', () => <G.GLoja3D />, 'loja'], ['/g/link', () => <G.GLink />, 'loja'], ['/g/equipe', () => <G.GEquipe />, 'equipe'], ['/g/conta', () => <G.GConta />], ['/g/contrato', () => <G.GContrato />], ['/g/tutorial', () => <G.GTutorial />], ['/g/mais', () => <G.Mais area="g" />], ['/g/novidades', () => <G.GNovidades />],
  ['/e', () => <Q.ECorridas />], ['/e/corrida/:id', p => <Q.ECorrida key={p.id} id={p.id} />], ['/e/equipe', () => <Q.EEquipe />], ['/e/precos', () => <Q.EPrecos />], ['/e/ocorrencias', () => <Q.EOcorrencias />], ['/e/historico', () => <Q.EHistorico />], ['/e/novidades', () => <Q.ENovidades />],
  ['/t', () => <T.TInicio />], ['/t/corrida/:id', p => <T.TCorrida key={p.id} id={p.id} />], ['/t/ganhos', () => <T.TGanhos />], ['/t/perfil', () => <T.TPerfil />], ['/t/novidades', () => <T.TNovidades />], ['/agora', () => <V.Agora />],
  ['/a', () => <Q.AGeral />], ['/a/pedidos', () => <Q.APedidos />], ['/a/pedido/:id', p => <Q.APedido key={p.id} id={p.id} />], ['/a/lojas', () => <Q.ALojas />], ['/a/loja/:id', p => <Q.ALoja key={p.id} id={p.id} />], ['/a/financeiro', () => <D.AFinanceiro />], ['/a/devolucoes', () => <D.ADevolucoes />], ['/a/planos', () => <D.APlanos />], ['/a/ocorrencias', () => <Q.AOcorrencias />], ['/a/avisos', () => <Q.AAvisos />], ['/a/usuarios', () => <Q.AUsuarios />], ['/a/cobertura', () => <Q.ACobertura />], ['/a/registro', () => <Q.ARegistro />], ['/a/config', () => <Q.AConfig />], ['/a/mais', () => <G.Mais area="a" />], ['/a/novidades', () => <Q.ANovidades />]];
/** Áreas de trabalho pedem o perfil certo. No servidor, a mesma regra vai valer no banco. */
function guarda(c: string, perm: string | undefined, s: ReturnType<typeof useEstado>): ReactNode | null {
  const a = c.split('/')[1]; if (!['g', 'e', 'a', 't'].includes(a)) return null; const m = eu(s);
  const ok = m?.ativo && (a === 'g' ? !!minhaLoja(s) : a === 't' ? m.papel === 'entregador' : a === 'e' ? ['coordenador', 'admin'].includes(m.papel) : ['admin', 'atendimento', 'financeiro'].includes(m.papel));
  if (!ok) return <Consumidor t="Área restrita" de="/"><Vazio i="lock" t={m && !m.ativo ? 'Seu acesso foi desligado' : NUVEM ? 'Sua conta não tem acesso a esta parte' : 'Entre com o perfil certo'} b={<Btn to="/entrar">{NUVEM ? 'Entrar' : 'Trocar de perfil'}</Btn>}>{a === 'g' ? 'Esta parte é de quem cuida de uma loja.' : 'Esta parte é da equipe VUPT.'}</Vazio></Consumidor>;
  if (perm && !possoEu(perm)) return <Painel area="g" t="Sem acesso" de="/g"><Vazio i="lock" t="Seu acesso não inclui esta parte" b={<Btn to="/g">Voltar</Btn>}>Peça ao dono da loja.</Vazio></Painel>;
  return null;
}
export function App() {
  const c = useCaminho(), s = useEstado(), p = c.split('?')[0].replace(/\/+$/, '') || '/';
  useEffect(() => { document.querySelector('h1')?.textContent && !p.startsWith('/l/') && (document.title = p === '/' ? 'VUPT, as lojas da cidade' : document.querySelector('h1')!.textContent + ' · VUPT'); }, [p]);
  if (NUVEM && !situacaoNuvem().pronto) return <div className="espera">Abrindo o VUPT…</div>;
  for (const r of ROTAS) { const x = r[0] === '/' ? (p === '/' ? {} : null) : casa(r[0], p); if (x) return <>{guarda(p, r[2], s) || r[1](x)}<Recado /></>; }
  return <><C.NaoAchei /><Recado /></>;
}

