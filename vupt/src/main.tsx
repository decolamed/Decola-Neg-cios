import { Component, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import './tema.css';
import { App } from './App';
import { reinicia, ligaNuvem, NUVEM } from './estado';
import { ligaOffline } from './nuvem/offline';
class Rede extends Component<{ children: ReactNode }, { e: boolean }> {
  state = { e: false }; static getDerivedStateFromError() { return { e: true }; } componentDidCatch(e: unknown) { console.error(e); }
  render() { return this.state.e ? <main className="espera"><b>Algo quebrou nesta tela.</b><button type="button" className="btn lime auto" onClick={() => { location.href = '/'; }}>Voltar ao início</button>{!NUVEM && <button type="button" className="btn claro auto" onClick={() => { reinicia(); location.href = '/'; }}>Recomeçar a demonstração</button>}</main> : this.props.children; }
}
if (NUVEM) { ligaNuvem(); ligaOffline().catch(() => { /* navegador sem suporte: o app funciona, só não abre sem internet */ }); }
createRoot(document.getElementById('raiz')!).render(<Rede><App /></Rede>);
