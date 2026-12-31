/** Administração: quanto a base ocupa, com o quê e quando agir. */
import { useEffect, useState } from 'react';
import { useEstado, faz, agora } from '../estado';
import { Painel } from '../moldura';
import * as U from '../ui';
import * as N from '../nucleo';
import { mede, tamanho, situacaoDe, LIMITE, type Situacao } from '../armazenamento';
const { P, Card, Btn, Pill, Item, Lista, KV, Aviso, Num, Grade, Duas, LogoLoja } = U;
const TX: Record<Situacao, [string, string, string]> = { folga: ['ok', 'Com folga', 'Nada a fazer agora.'], atencao: ['wa', 'Enchendo', 'Vale apagar fotos que não são mais usadas.'], cheio: ['ba', 'Quase cheio', 'Libere espaço: quando enche, as últimas mudanças se perdem ao fechar o app.'] };
/** O que o navegador guarda no total, contando as outras chaves do app. */
const guardado = () => { try { let n = 0; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; n += k.length + (localStorage.getItem(k) || '').length; } return n; } catch { return 0; } };
const Fio = ({ p, k }: { p: number; k?: Situacao }) => <div className={'fio ' + (k || '')} aria-hidden="true"><i style={{ width: Math.max(1.5, Math.min(100, p * 100)) + '%' }} /></div>;
export function AArmazenamento() {
  const s = useEstado(), m = mede(s), usado = Math.max(guardado(), m.total), p = usado / LIMITE, st = situacaoDe(usado), [k, t, d] = TX[st], pct = p < .01 ? 'menos de 1%' : Math.round(p * 100) + '%', maior = m.tipos[0]?.b || 1, [app, sapp] = useState(0);
  const velhas = s.vitrines.filter(v => v.foto && v.em + N.DIA < agora()), livre = velhas.reduce((a, v) => a + String(v.foto).length, 0);
  useEffect(() => { try { sapp(performance.getEntriesByType('resource').reduce((a, r: any) => a + (new URL(r.name).origin === location.origin ? r.decodedBodySize || 0 : 0), 0)); } catch { /* sem medição */ } }, []);
  return <Painel area="a" t="Armazenamento" sub="Quanto a base do VUPT está ocupando"><Card t={'Usando ' + pct} mais={<Pill k={k as any}>{t}</Pill>}><Fio p={p} k={st} /><P><b>{tamanho(usado)}</b> de cerca de 5 MB. {d}</P></Card>
    <Grade min={150}><Num r="Livre" v={tamanho(Math.max(0, LIMITE - usado))} /><Num r="Fotos guardadas" v={m.tipos.find(x => x.n === 'Fotos')?.q || 0} s={tamanho(m.tipos.find(x => x.n === 'Fotos')?.b || 0)} /><Num r="Produtos" v={s.produtos.length} s={'em ' + s.lojas.length + ' lojas'} /><Num r="Pedidos e vendas" v={s.pedidos.length + s.vendas.length} /></Grade>
    <Duas a={<Card t="O que ocupa mais"><div className="col" style={{ gap: 14 }}>{m.tipos.map(x => <div key={x.n}><div className="lin entre"><b>{x.n}</b><span>{tamanho(x.b)}</span></div><Fio p={x.b / maior} /></div>)}</div></Card>}
      b={<><Lista t="Lojas que mais ocupam">{m.lojas.slice(0, 6).map(l => <Item key={l.id} arte={<LogoLoja l={s.lojas.find(x => x.id === l.id)!} />} t={l.nome} s={l.fotos > 1024 ? tamanho(l.fotos) + ' em fotos' : 'Quase sem fotos próprias'} d={<b>{tamanho(l.b)}</b>} to={'/a/loja/' + l.id} />)}</Lista>
        {velhas.length > 0 && <Card t="Dá para liberar agora"><P>{velhas.length === 1 ? '1 foto de vitrine que já saiu do ar' : velhas.length + ' fotos de vitrines que já saíram do ar'}: {tamanho(livre)}.</P><Btn k="claro" i="trash" on={() => faz((x, a) => { x.vitrines.forEach(v => { if (v.em + N.DIA < a) v.foto = undefined; }); N.registra(x, x.pessoas.find(q => q.id === x.eu)?.nome || 'Equipe', 'Apagou fotos de vitrines vencidas', 'Armazenamento', a); }, 'Espaço liberado')}>Apagar essas fotos</Btn></Card>}</>} />
    <Aviso t="O que esta tela mede">Na demonstração, a base fica guardada neste aparelho, e não em um servidor. Outro celular tem a própria base, que não aparece aqui. Quando o servidor entrar, esta tela passa a mostrar a base única de todas as lojas.</Aviso>
    {app > 0 && <Card><KV l={[['Arquivos do app abertos nesta visita', tamanho(app)]]} /><small>São as telas e imagens que vêm da Vercel. Não contam no limite da base.</small></Card>}</Painel>;
}
