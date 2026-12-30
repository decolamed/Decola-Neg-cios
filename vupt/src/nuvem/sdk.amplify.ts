/** Login e API do AWS Amplify Gen 3. Só entra na montagem do Amplify (`vite.amplify.config.ts`). */
import { createClient } from '@aws-amplifygen3/backend-client-js';
import type { Sdk } from './sdk';
export type { Sdk, Pessoa, R } from './sdk';
const b: any = createClient(import.meta.env.AMPLIFY_BACKEND_URL, import.meta.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY);
const e = (x: any) => x?.error ? { erro: x.error.status === 0 || /UNAVAILABLE|CONNECTION_LIMIT/.test(x.error.code || '') ? 'rede' : x.error.code || 'desconhecido' } : {}, volta = (p: string) => location.origin + p;
export const sdk: Sdk | null = {
  rpc: (fn, args) => b.rpc(fn, args),
  sessao: async () => { const r = await b.auth.getSession(); if (r.error) return e(r).erro === 'rede' ? 'rede' : null; const u = r.data?.session?.user; return u ? { id: u.id, nome: u.name || '', email: u.email || '' } : null; },
  criar: async d => { const r = await b.auth.signUp.email({ email: d.email, password: d.senha, name: d.nome, callbackURL: volta('/') }); return { ...e(r), entrou: !!r.data?.session }; },
  entrar: async (email, senha) => e(await b.auth.signIn.email({ email, password: senha })), sair: async () => e(await b.auth.signOut()),
  esqueci: async email => e(await b.auth.requestPasswordReset({ email, redirectTo: volta('/nova-senha') })), novaSenha: async (token, senha) => e(await b.auth.resetPassword({ token, newPassword: senha })),
  reenviar: async email => e(await b.auth.resendVerificationEmail({ email, callbackURL: volta('/') })),
};
