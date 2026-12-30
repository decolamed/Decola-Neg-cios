/** Mesma montagem do app, com o endereço do servidor. As duas informações podem ficar no navegador: quem protege os dados são as regras do banco. */
import { defineConfig, mergeConfig } from 'vite';
import base from './vite.config';
declare const process: { env: Record<string, string | undefined> };
export default mergeConfig(base, defineConfig({ define: {
  'import.meta.env.AMPLIFY_BACKEND_URL': JSON.stringify(process.env.AMPLIFY_BACKEND_URL ?? ''),
  'import.meta.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY': JSON.stringify(process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY ?? ''),
} }));
