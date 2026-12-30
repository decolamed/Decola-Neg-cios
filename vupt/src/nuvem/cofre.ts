/** Onde ficam a cópia dos dados e a fila no aparelho. IndexedDB aguenta muito mais que o localStorage de hoje. */
export type Linha = Record<string, any>;
export interface Operacao { id: string; usuario: string; fn: string; args: Record<string, any>; criada: number; ordem: number; estado: 'espera' | 'erro' | 'conflito'; erro?: string; atual?: Linha }
export interface Cofre {
  linhas(tabela: string): Promise<Linha[]>;
  /** Grava várias tabelas de uma vez: ou entra tudo, ou nada. `limpa` esvazia antes. */
  grava(m: { limpa?: boolean; por?: [string, string, Linha][]; tira?: [string, string][]; meta?: Record<string, any> }): Promise<void>;
  meta(k: string): Promise<any>;
  fila(): Promise<Operacao[]>; poe(o: Operacao): Promise<void>; tira(id: string): Promise<void>;
  apagaTudo(): Promise<void>;
}
export function cofreMemoria(): Cofre {
  const d = new Map<string, Map<string, Linha>>(), m = new Map<string, any>(), f = new Map<string, Operacao>(), t = (n: string) => d.get(n) || (d.set(n, new Map()), d.get(n)!);
  return {
    linhas: async n => [...t(n).values()], meta: async k => m.get(k), fila: async () => [...f.values()].sort((a, b) => a.ordem - b.ordem),
    grava: async g => { if (g.limpa) d.clear(); g.por?.forEach(([n, k, l]) => t(n).set(k, l)); g.tira?.forEach(([n, k]) => t(n).delete(k)); Object.entries(g.meta || {}).forEach(([k, v]) => m.set(k, v)); },
    poe: async o => { f.set(o.id, structuredClone(o)); }, tira: async id => { f.delete(id); }, apagaTudo: async () => { d.clear(); m.clear(); f.clear(); },
  };
}
const pede = <T,>(r: IDBRequest<T>) => new Promise<T>((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const fim = (t: IDBTransaction) => new Promise<void>((ok, no) => { t.oncomplete = () => ok(); t.onerror = t.onabort = () => no(t.error); });
export async function cofreAparelho(nome = 'vupt-nuvem'): Promise<Cofre> {
  const ab = indexedDB.open(nome, 1);
  ab.onupgradeneeded = () => { ab.result.createObjectStore('dados', { keyPath: ['n', 'k'] }).createIndex('n', 'n'); ab.result.createObjectStore('meta'); ab.result.createObjectStore('fila', { keyPath: 'id' }); };
  const b = await pede(ab);
  return {
    linhas: async n => (await pede(b.transaction('dados').objectStore('dados').index('n').getAll(n))).map((x: any) => x.l),
    meta: k => pede(b.transaction('meta').objectStore('meta').get(k)),
    fila: async () => ((await pede(b.transaction('fila').objectStore('fila').getAll())) as Operacao[]).sort((x, y) => x.ordem - y.ordem),
    grava: g => { const t = b.transaction(['dados', 'meta'], 'readwrite'), d = t.objectStore('dados'), m = t.objectStore('meta'); if (g.limpa) d.clear(); g.por?.forEach(([n, k, l]) => d.put({ n, k, l })); g.tira?.forEach(([n, k]) => d.delete([n, k])); Object.entries(g.meta || {}).forEach(([k, v]) => m.put(v, k)); return fim(t); },
    poe: o => { const t = b.transaction('fila', 'readwrite'); t.objectStore('fila').put(o); return fim(t); },
    tira: id => { const t = b.transaction('fila', 'readwrite'); t.objectStore('fila').delete(id); return fim(t); },
    apagaTudo: () => { const t = b.transaction(['dados', 'meta', 'fila'], 'readwrite'); ['dados', 'meta', 'fila'].forEach(s => t.objectStore(s).clear()); return fim(t); },
  };
}
