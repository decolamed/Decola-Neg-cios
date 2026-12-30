/** Mesma montagem do app, com o servidor ligado. As duas informações podem ficar no navegador: quem protege os dados são as regras do banco. */
import { defineConfig, mergeConfig } from 'vite';
import { fileURLToPath } from 'node:url';
import base from './vite.config';
import { semBusca } from './sem-busca';
declare const process: { env: Record<string, string | undefined> };
for (const k of ['AMPLIFY_BACKEND_URL', 'AMPLIFY_BACKEND_PUBLISHABLE_KEY']) if (!process.env[k]) throw new Error('Falta ' + k + '. Quem preenche é o Amplify, no deploy ou no local run.');
export default mergeConfig(base, defineConfig({
  // troca a porta fechada pela de verdade
  plugins: [{ name: 'vupt-nuvem', enforce: 'pre', resolveId: (o: string, de?: string) => /(^|\/)sdk$/.test(o) && de?.includes('/src/') ? fileURLToPath(new URL('./src/nuvem/sdk.amplify.ts', import.meta.url)) : null }, semBusca(process.env.VUPT_INDEXAR)],
  define: {
    'import.meta.env.AMPLIFY_BACKEND_URL': JSON.stringify(process.env.AMPLIFY_BACKEND_URL),
    'import.meta.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY': JSON.stringify(process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY),
  },
}));
