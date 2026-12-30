/** Versões presas e proteção contra buscadores. `npx tsx testes/nuvem/montagem.teste.ts` */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { semBusca, robotsTxt } from '../../sem-busca';
const le = (f: string) => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
let n = 0; const teste = (nome: string, f: () => void) => { try { f(); n++; console.log('ok ', nome); } catch (e) { console.error('✗  ', nome); throw e; } };
const pac = JSON.parse(le('package.json')), instala = le('amplify.jsonc').match(/"install": "([^"]+)"/)![1], roteiro = le('preview-aws.sh'), exata = /^\d+\.\d+\.\d+$/;
const ate = instala.match(/--before=(\d{4}-\d\d-\d\d)/)![1];

teste('package.json só tem versão exata', () => { for (const [k, v] of Object.entries({ ...pac.dependencies, ...pac.devDependencies })) assert.match(v as string, exata, k); });
teste('react e react-dom na mesma versão', () => assert.equal(pac.dependencies.react, pac.dependencies['react-dom']));
teste('toda instalação do Amplify tem a mesma data limite, já passada', () => { const p = instala.split('&&'); assert.equal(p.length, 2); for (const x of p) assert.ok(x.includes('--before=' + ate), x); assert.ok(new Date(ate).getTime() < Date.now()); });
teste('SDK exato e igual ao do roteiro', () => { const v = instala.match(/backend-client-js@(\S+)$/)![1]; assert.match(v, exata); assert.ok(roteiro.includes('SDK=' + v + ';')); assert.ok(roteiro.includes('ATE=' + ate + ';')); });

const monta = (v?: string) => { const p = semBusca(v), arq: any[] = []; p.generateBundle.call({ emitFile: f => (arq.push(f), '') }); return { tags: p.transformIndexHtml(), arq }; };
teste('sem a variável, a página pede noindex', () => { const { tags } = monta(); assert.equal(tags.length, 1); assert.equal(tags[0].tag, 'meta'); assert.equal(tags[0].attrs.name, 'robots'); assert.match(tags[0].attrs.content, /^noindex, nofollow/); assert.match(tags[0].injectTo, /^head/); });
teste('valor errado continua bloqueando', () => { for (const v of ['', 'nao', 'false', '1', 'true', 'SIM ']) assert.equal(monta(v).tags.length, 1, v); });
teste('só VUPT_INDEXAR=sim libera', () => { const m = monta('sim'); assert.equal(m.tags.length + m.arq.length, 0); });
teste('robots.txt barra as fotos e deixa ler a página, senão o noindex não é visto', () => { const { arq } = monta(); assert.equal(arq[0].fileName, 'robots.txt'); assert.equal(arq[0].source, robotsTxt); assert.doesNotMatch(robotsTxt, /^Disallow: \/$/m); assert.match(robotsTxt, /\.jpg\$/); });
teste('a montagem do Amplify usa a proteção; a da demonstração não muda', () => { assert.match(le('vite.amplify.config.ts'), /semBusca\(process\.env\.VUPT_INDEXAR\)/); assert.doesNotMatch(le('vite.config.ts'), /semBusca/); });
console.log(`${n} verificações passaram`);
