/** Vitrine do dia: a loja publica, fica 24 horas no ar e o produto marcado abre na compra. */
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { flushSync } from 'react-dom';
import { useEstado, faz, minhaLoja, possoEu, agora, estado } from '../estado';
import { A, ir, busca as qs } from '../rota';
import { Painel } from '../moldura';
import * as U from '../ui';
import * as N from '../nucleo';
import { carregaPar, sobre } from './link';
import { PARES } from '../exemplo';
const { H, P, Lin, Card, Btn, BtnI, LogoLoja, Ic, Aviso } = U, rs = N.rs;
const VISTAS = 'vupt-vitrines-vistas'; const lidas = (): string[] => { try { return JSON.parse(localStorage.getItem(VISTAS) || '[]'); } catch { return []; } };
const marca = (id: string) => { try { localStorage.setItem(VISTAS, JSON.stringify([...new Set([...lidas(), id])].slice(-200))); } catch { /* sem armazenamento */ } };
const haQuanto = (v: N.Vitrine) => { const h = Math.floor((agora() - v.em) / N.HORA); return h < 1 ? 'agora há pouco' : 'há ' + h + (h > 1 ? ' horas' : ' hora'); };
export const Cena = ({ v }: { v: Pick<N.Vitrine, 'foto' | 'arte' | 'fundo'> }) => v.foto ? <img className="vtf" src={v.foto} alt="" /> : <div className="vtf" style={{ background: `radial-gradient(120% 70% at 50% 42%, color-mix(in srgb, ${v.fundo} 55%, #fff) 0, ${v.fundo} 62%)` }}>{v.arte && <U.Arte n={v.arte} />}</div>;
export const Marcado = ({ p }: { p: N.Produto }) => <><U.Foto p={p} s={54} /><span className="cr"><b>{p.nome}</b><span className="preco">{N.disponivel(p) ? rs(p.preco) : 'Esgotado'}</span></span><em>{N.disponivel(p) ? 'Comprar' : 'Ver'}</em></>;
/** Texto que a loja escreveu em cima da foto. */
export function Escrito({ t, x }: { t: string; x: N.TextoV }) { useEffect(() => carregaPar(x.letra), [x.letra]); return <div className="escr" style={{ left: x.x + '%', top: x.y + '%', fontSize: x.tam + 'cqw', fontFamily: `'${PARES[x.letra]?.t}', Montserrat, sans-serif`, color: x.faixa ? sobre(x.cor) : x.cor }}><span className={x.faixa ? 'fx' : ''} style={x.faixa ? { background: x.cor } : undefined}>{t}</span></div>; }
/** Uma pilha por loja, na ordem da publicação mais nova. */
const pilhas = (s: N.Estado, t: number) => { const o: { l: N.Loja; v: N.Vitrine[] }[] = []; for (const v of [...N.noAr(s, t)].sort((a, b) => b.em - a.em)) { const k = o.find(x => x.l.id === v.loja); if (k) k.v.unshift(v); else o.push({ l: s.lojas.find(x => x.id === v.loja)!, v: [v] }); } return o; };
export function FaixaVitrine({ loja, site }: { loja?: string; site?: boolean }) {
  const s = useEstado(), vi = lidas(), l = pilhas(s, agora()).filter(x => !loja || x.l.id === loja), minha = !loja && !site && possoEu('loja') ? minhaLoja(s) : null, posta = minha && !minha.bloqueada && minha.montagem === undefined ? minha : null; if (!l.length && !posta) return null; const cards = loja && l.length ? l[0].v.map(v => ({ l: l[0].l, v: [v] })) : l;
  return <section className="vts"><Lin className="entre"><H s={22}>{loja ? 'Vitrine de hoje' : 'Agora na cidade'}</H>{!site && <A to={'/agora' + (loja ? '?loja=' + loja : '')}>Ver tudo</A>}</Lin><div className="vtl">{posta && <A to="/g/postar" className="vtc novo" rotulo="Postar na vitrine"><i><Ic n="camera" s={30} /></i><span>Postar agora</span></A>}{cards.map(x => { const v = x.v[x.v.length - 1]; return <A key={v.id} to={'/agora?v=' + v.id + (site ? '&site=1' : '')} className={U.cx('vtc', x.v.every(y => vi.includes(y.id)) && 'vista')} rotulo={x.l.nome + ': ' + v.texto}><Cena v={v} /><LogoLoja l={x.l} s={38} /><span>{loja ? v.texto : x.l.nome}</span></A>; })}</div></section>;
}
/** Tela cheia. Tocar passa as publicações da loja; arrastar leva para a loja do lado, e a tela acompanha o dedo. */
export function Agora() {
  const s = useEstado(), par = useRef(qs()).current, site = !!par.get('site');
  const [l] = useState(() => { const o = pilhas(estado(), agora()), so = par.get('loja') || (site && o.find(x => x.v.some(v => v.id === par.get('v')))?.l.id); return so ? o.filter(x => x.l.id === so) : o; }), ini = Math.max(0, l.findIndex(x => x.v.some(v => v.id === par.get('v'))));
  const [js, sjs] = useState<number[]>(() => { const vi = lidas(); return l.map((x, k) => Math.max(0, x.v.findIndex(v => k === ini && par.get('v') ? v.id === par.get('v') : !vi.includes(v.id)))); });
  const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches, [i, si] = useState(ini), [pausa, sp] = useState(calmo), [seg, ss] = useState(false), [den, sd] = useState(false), tr = useRef<HTMLDivElement>(null), g = useRef({ on: false, x: 0, y: 0, t: 0, ux: 0, ut: 0, vel: 0, eixo: '', arrastou: false }), x = l[i], j = js[i], v = x?.v[j];
  const sai = () => { if (site && x) ir('/l/' + x.l.id); else ir(par.get('loja') ? '/loja/' + par.get('loja') : '/'); };
  const solto = () => { const e = tr.current; if (!e) return; e.classList.remove('pega'); e.style.setProperty('--f', '0'); e.style.setProperty('--dy', '0px'); };
  const loja = (d: 1 | -1) => { const k = i + d; if (k >= l.length) return sai(); if (k < 0) return solto(); flushSync(() => si(k)); solto(); };
  const vai = (d: 1 | -1) => { if (d > 0 ? j + 1 < x.v.length : j > 0) sjs(a => a.map((n, k) => k === i ? n + d : n)); else loja(d); };
  useEffect(() => { if (!v) return; marca(v.id); faz(e => { const y = e.vitrines.find(z => z.id === v.id); if (y) y.vistas++; N.nota(e, 'vi_vitrine', { p_id: v.id }); }); }, [v?.id]);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (den) return; if (e.key === 'ArrowRight') vai(1); else if (e.key === 'ArrowLeft') vai(-1); else if (e.key === 'Escape') sai(); }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); });
  if (!v) return <div className="espera"><H s={24}>Nenhuma vitrine no ar agora</H><Btn auto to="/">Voltar</Btn></div>;
  const desce = (e: PointerEvent) => { if (den || !e.isPrimary || (e.pointerType === 'mouse' && e.button)) return; g.current = { on: true, x: e.clientX, y: e.clientY, t: Date.now(), ux: e.clientX, ut: e.timeStamp, vel: 0, eixo: '', arrastou: false }; ss(true); };
  const move = (e: PointerEvent) => {
    const d = g.current, el = tr.current!; if (!d.on) return; let dx = e.clientX - d.x; const dy = e.clientY - d.y;
    if (!d.eixo) { if (Math.hypot(dx, dy) < 9) return; d.eixo = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'; d.arrastou = true; el.setPointerCapture(e.pointerId); el.classList.add('pega'); }
    if (e.timeStamp > d.ut) { d.vel = .7 * (e.clientX - d.ux) / (e.timeStamp - d.ut) + .3 * d.vel; d.ux = e.clientX; d.ut = e.timeStamp; }
    if (d.eixo === 'x') { if ((dx > 0 && !i) || (dx < 0 && i === l.length - 1)) dx *= .3; el.style.setProperty('--f', String(dx / el.clientWidth)); } else el.style.setProperty('--dy', Math.max(0, dy) + 'px');
  };
  const sobe = (e: PointerEvent, cancela = false) => {
    const d = g.current, el = tr.current!; if (!d.on) return; d.on = false; ss(false); const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (d.eixo && cancela) return solto();
    if (d.eixo === 'y') return dy > 110 ? sai() : solto();
    if (d.eixo === 'x') { const parado = e.timeStamp - d.ut > 90, dir = !parado && Math.abs(d.vel) > .35 ? -Math.sign(d.vel) : Math.abs(dx) > el.clientWidth * .3 ? -Math.sign(dx) : 0; return dir ? loja(dir as 1 | -1) : solto(); }
    if (cancela || (e.target as Element).closest('a,button') || Date.now() - d.t > 350) return; vai(e.clientX - el.getBoundingClientRect().left < el.clientWidth * .3 ? -1 : 1);
  };
  const ab = (para: string) => { faz(e => { const y = e.vitrines.find(z => z.id === v.id); if (y) y.toques++; N.nota(e, 'vi_vitrine', { p_id: v.id, p_tocou: true }); }); ir(para); };
  return <div className="vt"><div ref={tr} className={U.cx('vtk', seg && 'segura', (pausa || seg || den) && 'para')} onPointerDown={desce} onPointerMove={move} onPointerUp={e => sobe(e)} onPointerCancel={e => sobe(e, true)} onDragStart={e => e.preventDefault()} onClickCapture={e => { if (g.current.arrastou) { e.preventDefault(); e.stopPropagation(); g.current.arrastou = false; } }}>
    {l.map((q, k) => { if (Math.abs(k - i) > 1) return null; const n = js[k], w = q.v[n], p = s.produtos.find(y => y.id === w.pid), eu = k === i; return <section key={q.l.id} className="vtp" style={{ '--k': k - i } as any} inert={!eu} aria-label={q.l.nome}><div className="vtg" key={w.id}><Cena v={w} />{w.tx && w.texto && <Escrito t={w.texto} x={w.tx} />}</div>
      <div className="vth"><div className="vtb" aria-hidden="true">{q.v.map((y, z) => <i key={y.id}><span className={z < n || (z === n && calmo) ? 'cheia' : z === n && eu ? 'enche' : ''} onAnimationEnd={() => vai(1)} /></i>)}</div><Lin><A to={'/loja/' + q.l.id} className="vtq"><LogoLoja l={q.l} s={42} /><span><H n={eu ? 1 : 2} s={17}>{q.l.nome}</H><small>{haQuanto(w)}</small></span></A><span className="cr" />{!calmo && <BtnI i={pausa ? 'play' : 'pause'} r={pausa ? 'Continuar' : 'Pausar'} on={() => sp(!pausa)} />}<BtnI i="x" r="Fechar" on={sai} /></Lin></div>
      <div className="vtr">{!w.tx && w.texto && <P s={21}>{w.texto}</P>}{p && <button type="button" className="vtm" onClick={() => ab(site ? '/l/' + q.l.id + '?p=' + p.id : '/produto/' + p.id)}><Marcado p={p} /></button>}<Lin><button type="button" className="vtx" onClick={() => ab(site ? '/l/' + q.l.id : '/loja/' + q.l.id)}>Entrar na loja</button><button type="button" className="vtx" onClick={() => sd(true)}>Denunciar</button></Lin></div></section>; })}</div>
    <div className="vts2"><BtnI i="left" r="Anterior" k="br" on={() => vai(-1)} /><BtnI i="right" r="Próxima" k="br" on={() => vai(1)} /></div>
    {den && <U.Janela t="O que há de errado?" fecha={() => sd(false)}>{['O produto não é o da foto', 'Foto de outra pessoa', 'Produto proibido', 'Conteúdo ofensivo'].map(m => <Btn key={m} k="claro" on={() => { faz((e, t) => { const y = e.vitrines.find(z => z.id === v.id); if (y) y.denuncia = m; N.nota(e, 'denunciar_vitrine', { p_id: v.id, p_motivo: m }); N.avisa(e, 'admin', 'Vitrine denunciada', x.l.nome + ': ' + m, '/a/ocorrencias', t); }, 'Obrigado. A equipe VUPT vai olhar.'); sd(false); }}>{m}</Btn>)}</U.Janela>}</div>;
}
export function GVitrine() {
  const s = useEstado(), l = minhaLoja(s)!, t = agora(), meus = s.vitrines.filter(v => v.loja === l.id), no = meus.filter(v => v.em + N.DIA > t), fim = meus.filter(v => !no.includes(v)), apaga = (id: string) => faz(e => { e.vitrines = e.vitrines.filter(x => x.id !== id); N.nota(e, 'apagar_vitrine', { p_id: id }); }, 'Apagada');
  const L = (v: N.Vitrine) => { const q = s.produtos.find(x => x.id === v.pid), viva = v.em + N.DIA > t; return <div key={v.id} className="item"><div className="vtmini"><Cena v={v} /></div><span className="cr"><b>{v.texto || q?.nome || 'Sem texto'}</b><small>{viva ? 'Sai em ' + Math.max(1, Math.ceil((v.em + N.DIA - t) / N.HORA)) + ' h · ' : ''}{v.vistas} vistas · {v.toques} toques</small></span><BtnI i="trash" r="Apagar" on={() => apaga(v.id)} /></div>; };
  return <Painel area="g" t="Vitrine do dia" sub="Fica 24 horas no ar">{l.bloqueada ? <Aviso k="wa" t="A loja está bloqueada">As publicações voltam quando a loja for liberada.</Aviso> : <A to="/g/postar" className="posta"><i><Ic n="camera" s={34} /></i><span><H s={22}>Postar agora</H>Tire a foto, escreva e publique</span></A>}
    <U.Lista t="No ar" mais={no.length > 0 && <A to={'/agora?loja=' + l.id + '&v=' + no[0].id}>Ver como o cliente vê</A>} vazio="Nada no ar agora.">{no.map(L)}</U.Lista>{fim.length > 0 && <U.Lista t="Encerradas">{fim.map(L)}</U.Lista>}</Painel>;
}
