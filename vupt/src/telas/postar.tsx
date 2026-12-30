/** Postar na vitrine: câmera aberta, foto, texto em cima, produto e pronto. */
import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { useEstado, faz, minhaLoja, recado } from '../estado';
import { ir, useCaminho } from '../rota';
import * as U from '../ui';
import * as N from '../nucleo';
import { carregaPar, sobre } from './link';
import { PARES } from '../exemplo';
import { Cena, Escrito, Marcado } from './vitrine';
import { JanelaCor } from './cor';
const { Btn, BtnI, Ic, H, P } = U;
const TINTAS = ['#FFFFFF', '#111111', '#C5F808', '#451FC1', '#E9447C', '#C4161C', '#F0563A', '#FFD23F', '#0A6B39', '#0B9BD7'], LETRAS = ['basica', 'forte', 'elegante', 'alegre'], FUNDO0 = '#451FC1', TX0: N.TextoV = { x: 50, y: 42, tam: 9, cor: '#FFFFFF', faixa: false, letra: 'basica' };
const prende = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
export function Postar() {
  const s = useEstado(), l = minhaLoja(s)!, editando = useCaminho().includes('editar=1'), [f, sf] = U.useCampo<{ foto: string; fundo: string; pid: string; texto: string; tx: N.TextoV; tem: boolean }>({ foto: '', fundo: FUNDO0, pid: '', texto: '', tx: TX0, tem: false });
  const comeca = (o: Partial<typeof f>) => { sf({ tem: true, ...o }); ir('/g/postar?editar=1'); };
  if (l.bloqueada) return <div className="espera"><H s={24}>A loja está bloqueada</H><Btn auto to="/g">Voltar</Btn></div>;
  return <div className="ps">{editando && f.tem ? <Editar f={f} sf={sf} l={l} /> : <Camera pronta={foto => comeca({ foto })} soTexto={() => comeca({ foto: '' })} />}</div>;
}
function Camera({ pronta, soTexto }: { pronta: (f: string) => void; soTexto: () => void }) {
  const vd = useRef<HTMLVideoElement>(null), ga = useRef<HTMLInputElement>(null), cm = useRef<HTMLInputElement>(null), [lado, sl] = useState<'environment' | 'user'>('environment'), [st, ss] = useState<'abrindo' | 'ok' | 'nao'>('abrindo');
  useEffect(() => {
    let vivo = true, m: MediaStream | undefined; ss('abrindo');
    (async () => { try { m = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: lado }, width: { ideal: 1920 }, height: { ideal: 1080 } } }); if (!vivo) { m.getTracks().forEach(t => t.stop()); return; } vd.current!.srcObject = m; await vd.current!.play(); if (vivo) ss('ok'); } catch { if (vivo) ss('nao'); } })();
    return () => { vivo = false; m?.getTracks().forEach(t => t.stop()); };
  }, [lado]);
  /** Guarda só o pedaço que aparece na tela. */
  const tira = () => { if (st !== 'ok') { cm.current?.click(); return; } const v = vd.current!, r = v.getBoundingClientRect(), k = Math.max(r.width / v.videoWidth, r.height / v.videoHeight), w = r.width / k, h = r.height / k, e = Math.min(1, 1280 / h), c = document.createElement('canvas'); c.width = w * e; c.height = h * e; const g = c.getContext('2d')!; if (lado === 'user') { g.translate(c.width, 0); g.scale(-1, 1); } g.drawImage(v, (v.videoWidth - w) / 2, (v.videoHeight - h) / 2, w, h, 0, 0, c.width, c.height); pronta(c.toDataURL('image/jpeg', .78)); };
  const arq = async (e: ChangeEvent<HTMLInputElement>) => { const a = e.target.files?.[0]; e.target.value = ''; if (a) try { pronta(await U.lerFoto(a, 1280)); } catch { recado('Não deu para abrir esta foto.', true); } };
  return <div className="pso"><video ref={vd} className={lado === 'user' ? 'esp' : ''} playsInline muted aria-label="Câmera" hidden={st === 'nao'} />{st === 'nao' && <div className="psn"><Ic n="camera" s={46} /><H n={1} s={24}>A câmera não abriu</H><P>Libere a câmera no navegador, ou toque no botão para usar a câmera do celular.</P></div>}
    <input ref={ga} type="file" accept="image/*" hidden aria-label="Foto da galeria" onChange={arq} /><input ref={cm} type="file" accept="image/*" capture="environment" hidden aria-label="Foto da câmera" onChange={arq} />
    <div className="pst"><BtnI i="x" r="Fechar" on={() => ir('/g/vitrine', true)} />{st === 'ok' && <BtnI i="swap" r="Virar a câmera" on={() => sl(lado === 'user' ? 'environment' : 'user')} />}</div>
    <div className="psb"><div className="psc"><button type="button" onClick={() => ga.current?.click()}><i><Ic n="image" /></i>Galeria</button><button type="button" className="disp" aria-label="Tirar foto" disabled={st === 'abrindo'} onClick={tira} /><button type="button" onClick={soTexto}><i>Aa</i>Sem foto</button></div></div></div>;
}
function Editar({ f, sf, l }: { f: { foto: string; fundo: string; pid: string; texto: string; tx: N.TextoV }; sf: (p: any) => void; l: N.Loja }) {
  const s = useEstado(), pr = s.produtos.filter(p => p.loja === l.id && p.ativo), p = pr.find(x => x.id === f.pid), [esc, se] = useState(!f.foto && !f.texto), [prod, sp] = useState(false), [cor, sc] = useState(false), [q, sq] = useState(''), palco = useRef<HTMLDivElement>(null), d = useRef({ on: false, mexeu: false, x: 0, y: 0, ox: 0, oy: 0 });
  useEffect(() => LETRAS.forEach(carregaPar), []);
  const foto = f.foto, vazio = !foto && !p && !f.texto.trim();
  const poe = async () => { if (await faz((e, a) => { N.publica(e, { loja: l.id, foto: foto || p?.foto || undefined, arte: foto || p?.foto ? undefined : p?.arte, fundo: f.fundo, texto: f.texto.trim(), tx: f.texto.trim() ? f.tx : undefined, pid: f.pid || undefined }, a); return true; }, 'No ar por 24 horas')) ir('/g/vitrine', true); };
  return <div className="pso" ref={palco}><button type="button" aria-label="Escrever" style={{ position: 'absolute', inset: 0, border: 0, padding: 0, background: 'none' }} onClick={() => se(true)}><Cena v={{ foto: foto || p?.foto, arte: p?.arte, fundo: f.fundo }} /></button>
    {f.texto.trim() && !esc && <div onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); d.current = { on: true, mexeu: false, x: e.clientX, y: e.clientY, ox: f.tx.x, oy: f.tx.y }; }} onPointerMove={e => { const a = d.current; if (!a.on) return; const dx = e.clientX - a.x, dy = e.clientY - a.y, r = palco.current!.getBoundingClientRect(); if (!a.mexeu && Math.hypot(dx, dy) < 6) return; a.mexeu = true; sf({ tx: { ...f.tx, x: prende(a.ox + dx / r.width * 100, 12, 88), y: prende(a.oy + dy / r.height * 100, 16, 74) } }); }} onPointerUp={() => { const a = d.current; a.on = false; if (!a.mexeu) se(true); }} onPointerCancel={() => { d.current.on = false; }}><Escrito t={f.texto} x={f.tx} /></div>}
    {!esc && <><div className="pst"><BtnI i="left" r="Voltar para a câmera" on={() => history.back()} /></div><div className="psb">{p && <div className="vtm"><Marcado p={p} /></div>}<div className="psf"><button type="button" onClick={() => se(true)}><i>Aa</i>Texto</button><button type="button" onClick={() => sp(true)}><i><Ic n="tag" /></i>{p ? 'Trocar produto' : 'Produto'}</button>{!foto && !p?.foto && <button type="button" onClick={() => sc(true)}><i className="c" style={{ background: f.fundo }} />Fundo</button>}</div><Btn off={vazio} on={poe}>Publicar por 24 horas</Btn></div></>}
    {esc && <div className="pse"><U.Lin className="entre"><Btn sm auto k="claro" on={() => sf({ tx: { ...f.tx, faixa: !f.tx.faixa } })}>{f.tx.faixa ? 'Tirar faixa' : 'Pôr faixa'}</Btn><Btn sm auto on={() => se(false)}>Pronto</Btn></U.Lin><div className="fil">{TINTAS.map(c => <button key={c} type="button" className="bol" style={{ background: c }} aria-label={'Cor ' + c} aria-pressed={f.tx.cor === c} onClick={() => sf({ tx: { ...f.tx, cor: c } })} />)}</div><div className="fil">{LETRAS.map(k => <button key={k} type="button" className="let" aria-pressed={f.tx.letra === k} style={{ fontFamily: `'${PARES[k].t}'` }} onClick={() => sf({ tx: { ...f.tx, letra: k } })}>{PARES[k].nome}</button>)}</div><U.Lin><small style={{ color: '#fff' }}>Tamanho</small><input type="range" min={5} max={15} step={.5} value={f.tx.tam} aria-label="Tamanho do texto" onChange={e => sf({ tx: { ...f.tx, tam: +e.target.value } })} /></U.Lin>
      <textarea autoFocus value={f.texto} maxLength={90} placeholder="Escreva aqui" aria-label="Texto da vitrine" style={{ fontSize: `max(16px, ${f.tx.tam}cqw)`, fontFamily: `'${PARES[f.tx.letra].t}', Montserrat, sans-serif`, color: f.tx.faixa ? sobre(f.tx.cor) : f.tx.cor, ...(f.tx.faixa ? { background: f.tx.cor, borderRadius: 20 } : {}) }} onChange={e => sf({ texto: e.target.value })} /></div>}
    {prod && <U.Janela t="Qual produto é este?" fecha={() => sp(false)}>{pr.length > 6 && <U.Busca v={q} on={sq} ph="Buscar produto" />}<small>Quem tocar na vitrine abre o produto para comprar. O preço vem do cadastro.</small><div className="lpr">{f.pid && <U.Item i="x" t="Sem produto" on={() => { sf({ pid: '' }); sp(false); }} />}{pr.filter(x => x.nome.toLowerCase().includes(q.trim().toLowerCase())).map(x => <U.Item key={x.id} arte={<U.Foto p={x} s={52} />} t={x.nome} s={N.rs(x.preco)} on={() => { sf({ pid: x.id }); sp(false); }} />)}</div></U.Janela>}
    {cor && <JanelaCor t="Cor do fundo" v={f.fundo} on={fundo => sf({ fundo })} fecha={() => sc(false)} da={[l.link.cor, l.link.botao, l.c1]} />}</div>;
}
