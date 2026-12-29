/** Escolha de cor: cores prontas e, na mesma tela, o ajuste livre com o dedo. */
import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import * as U from '../ui';
const { Btn, Ic, Lin } = U;
type HSV = [number, number, number];
export const hsv = (h: string): HSV => { const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255), m = Math.max(r, g, b), d = m - Math.min(r, g, b); return [d ? 60 * (m === r ? ((g - b) / d + 6) % 6 : m === g ? (b - r) / d + 2 : (r - g) / d + 4) : 0, m ? d / m : 0, m]; };
export const hex = ([h, s, v]: HSV) => '#' + [5, 3, 1].map(n => { const k = (n + h / 60) % 6; return Math.round(255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1)))).toString(16).padStart(2, '0'); }).join('').toUpperCase();
const FORTES = ['#C4161C', '#F0563A', '#E8730C', '#F2A900', '#FFD23F', '#C5F808', '#5FA83A', '#0A6B39', '#0E7A5F', '#12A5A5', '#0B9BD7', '#1D4ED8', '#14284B', '#451FC1', '#7B3FE4', '#5A1A6E', '#A81E5B', '#E9447C', '#F7A1B8', '#8F5216', '#4A3228', '#6B7280', '#111111', '#FFFFFF'];
const FUNDOS = ['#FFFFFF', '#FAFBF7', '#FBF9F6', '#FFF9EE', '#FCF5EA', '#F8F3ED', '#FFF1F3', '#F6F0FF', '#EEF4FF', '#ECFAF4', '#F3F4F6', '#E9E4DA', '#14100E', '#160B1C', '#0B0D14', '#0C1B2A', '#0C2118', '#19194C'];
/** Arrasta dentro de uma área e devolve a posição de 0 a 1. */
function Area({ on, className, style, children, rotulo, seta }: { on: (x: number, y: number) => void; className: string; style?: any; children: ReactNode; rotulo: string; seta: (dx: number, dy: number) => void }) {
  const v = (e: PointerEvent<HTMLDivElement>) => { const r = e.currentTarget.getBoundingClientRect(), l = (n: number) => Math.max(0, Math.min(1, n)); on(l((e.clientX - r.left) / r.width), l((e.clientY - r.top) / r.height)); };
  return <div className={className} style={style} tabIndex={0} role="group" aria-label={rotulo + ', use as setas'} onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); v(e); }} onPointerMove={e => { if (e.currentTarget.hasPointerCapture(e.pointerId)) v(e); }} onKeyDown={e => { const k = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as any)[e.key]; if (k) { e.preventDefault(); seta(k[0], k[1]); } }}>{children}</div>;
}
export function JanelaCor({ t, v, on, fecha, da = [], fundo, amostra }: { t: string; v: string; on: (v: string) => void; fecha: () => void; da?: string[]; fundo?: boolean; amostra?: (c: string) => ReactNode }) {
  const ini = useRef(v).current, [c, sc] = useState<HSV>(() => hsv(v)), at = hex(c), [tx, st] = useState(at.slice(1)), P = fundo ? FUNDOS : FORTES, [aba, sa] = useState('p');
  const poe = (n: HSV) => { sc(n); st(hex(n).slice(1)); on(hex(n)); }, pronta = (x: string) => poe(hsv(x)), lim = (n: number, m = 1) => Math.max(0, Math.min(m, n));
  const bol = (x: string) => <button key={x} type="button" className="bol" style={{ background: x }} aria-label={'Cor ' + x} aria-pressed={at === x} onClick={() => pronta(x)}>{at === x && <Ic n="check" s={20} w={3.5} />}</button>;
  const suas = [...new Set(da.map(x => x.toUpperCase()))].slice(0, 6);
  return <U.Janela t={t} fecha={() => { on(ini); fecha(); }}>{amostra ? amostra(at) : <div className="amc" style={{ background: at }} />}
    <div className="abas"><U.Seg op={[['p', 'Prontas'], ['j', 'Personalizar']]} v={aba} on={sa} /></div>{aba === 'p' ? <>{suas.length > 0 && <div><small>Cores da sua loja</small><div className="bols">{suas.map(bol)}</div></div>}
    <div>{suas.length > 0 && <small>Outras cores</small>}<div className="bols">{P.map(bol)}</div></div></>
    : <div className="col" style={{ gap: 14 }}><small>Arraste para achar a cor</small><Area className="sv" rotulo="Tom da cor" style={{ '--mt': hex([c[0], 1, 1]) }} on={(x, y) => poe([c[0], x, 1 - y])} seta={(x, y) => poe([c[0], lim(c[1] + x * .03), lim(c[2] - y * .03)])}><i style={{ left: c[1] * 100 + '%', top: (1 - c[2]) * 100 + '%', background: at }} /></Area>
      <Area className="mat" rotulo="Cor" on={x => poe([Math.min(359.9, x * 360), c[1] < .08 ? .7 : c[1], c[2] < .15 ? .8 : c[2]])} seta={x => poe([(c[0] + x * 4 + 360) % 360, c[1], c[2]])}><i style={{ left: c[0] / 3.6 + '%', background: hex([c[0], 1, 1]) }} /></Area>
      <label className="hexc"><span>Código da cor</span><b>#</b><input value={tx} maxLength={7} spellCheck={false} autoCapitalize="characters" onChange={e => { const n = e.target.value.replace(/[^0-9a-f]/gi, '').slice(0, 6).toUpperCase(); st(n); if (n.length === 6) { sc(hsv('#' + n)); on('#' + n); } }} /></label></div>}
    <Lin className="jpe"><Btn k="claro" on={() => { on(ini); fecha(); }}>Cancelar</Btn><Btn on={fecha}>Usar esta cor</Btn></Lin></U.Janela>;
}
/** Linha com a cor atual. Tocar abre a escolha. */
export function Cor({ r, s, v, on, da, fundo, amostra }: { r: string; s?: string; v: string; on: (v: string) => void; da?: string[]; fundo?: boolean; amostra?: (c: string) => ReactNode }) {
  const [ab, sa] = useState(false); return <><button type="button" className="lcor" onClick={() => sa(true)}><i style={{ background: v }} /><span className="cr"><b>{r}</b>{s && <small>{s}</small>}</span><span className="tr">Trocar</span></button>{ab && <JanelaCor t={r} v={v} on={on} fecha={() => sa(false)} da={da} fundo={fundo} amostra={amostra} />}</>;
}
