/** Porta para o login e a API. Neste arquivo ela está fechada: é o que mantém o app de demonstração igual. O Amplify troca este arquivo por `sdk.amplify.ts` ao montar o site. */
import type { Resposta } from './sincronia';
export interface Pessoa { id: string; nome: string; email: string }
/** `erro` é o código do serviço de login; `rede` quando nem chegou lá. */
export type R = Promise<{ erro?: string }>;
export interface Sdk {
  rpc(fn: string, args: Record<string, any>): PromiseLike<Resposta>;
  sessao(): Promise<Pessoa | null | 'rede'>;
  criar(d: { nome: string; email: string; senha: string }): Promise<{ erro?: string; entrou?: boolean }>;
  entrar(email: string, senha: string): R; sair(): R; esqueci(email: string): R; novaSenha(token: string, senha: string): R; reenviar(email: string): R;
}
export const sdk: Sdk | null = null as Sdk | null;
