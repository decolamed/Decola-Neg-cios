/**
 * O site do Amplify não aparece nas buscas, a não ser que o ambiente tenha VUPT_INDEXAR=sim.
 * O padrão é bloquear: o Amplify não informa à montagem em qual ambiente ela está. A demonstração da Vercel não passa por aqui.
 */
export const ROBOS = 'noindex, nofollow, noarchive, noimageindex';
/** Libera a leitura das páginas de propósito: o buscador só obedece ao noindex se puder ler a página. */
export const robotsTxt = 'User-agent: *\nDisallow: /*.jpg$\nDisallow: /*.png$\nAllow: /\n';
export function semBusca(indexar?: string) {
  const livre = indexar === 'sim';
  return {
    name: 'vupt-sem-busca',
    transformIndexHtml: () => livre ? [] : [{ tag: 'meta', attrs: { name: 'robots', content: ROBOS }, injectTo: 'head-prepend' as const }],
    generateBundle(this: { emitFile(f: { type: 'asset'; fileName: string; source: string }): string }) { if (!livre) this.emitFile({ type: 'asset', fileName: 'robots.txt', source: robotsTxt }); },
  };
}
