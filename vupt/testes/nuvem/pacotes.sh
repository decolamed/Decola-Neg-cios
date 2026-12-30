#!/usr/bin/env bash
# Gera (só se faltar) e valida o package-lock.json. Precisa de internet para o npm. Não usa AWS. `bash testes/nuvem/pacotes.sh`
set -uo pipefail
cd "$(dirname "$0")/../.."; ATE=2026-12-15; RUIM=0; T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
eh() { if eval "$2" >"$T/s" 2>&1; then echo "ok  $1"; else echo "✗   $1"; tail -15 "$T/s" | sed 's/^/      /'; RUIM=1; fi; }
echo "node $(node -v), npm $(npm -v)"
if [[ ! -f package-lock.json ]]; then eh "gera o package-lock.json só com pacotes de até $ATE" 'npm install --package-lock-only --ignore-scripts --no-audit --no-fund --before=$ATE'; fi
SHA=$(sha256sum package-lock.json | cut -d' ' -f1)
cat > "$T/confere.cjs" <<'J'
const l = JSON.parse(require('fs').readFileSync('package-lock.json')), p = JSON.parse(require('fs').readFileSync('package.json')), ruim = [], x = Object.entries(l.packages).filter(([k]) => k);
if (l.lockfileVersion !== 3) ruim.push('lockfileVersion ' + l.lockfileVersion);
for (const [k, v] of x) { if (!/^\d+\.\d+\.\d+/.test(v.version || '')) ruim.push(k + ': sem versão'); if (!/^sha512-/.test(v.integrity || '')) ruim.push(k + ': sem sha512'); if (!(v.resolved || '').startsWith('https://registry.npmjs.org/')) ruim.push(k + ': origem ' + v.resolved); }
for (const [k, v] of Object.entries({ ...p.dependencies, ...p.devDependencies })) if (l.packages['node_modules/' + k]?.version !== v) ruim.push(k + ': package.json ' + v + ', lock ' + l.packages['node_modules/' + k]?.version);
console.log(x.length + ' pacotes'); if (ruim.length) { console.log(ruim.join('\n')); process.exit(1); }
J
eh "todo pacote tem versão, sha512 e vem do npm oficial, igual ao package.json" 'node "$T/confere.cjs"'; echo "    $(head -1 "$T/s")"
arvore() { npm ls --all --parseable --long 2>/dev/null | sed 's/^[^:]*://' | sort | sha256sum; }
eh "npm ci funciona" 'rm -rf node_modules && npm ci --no-audit --no-fund'; A1=$(arvore)
eh "npm ci de novo instala a mesma árvore" 'rm -rf node_modules && npm ci --no-audit --no-fund && [[ "$(arvore)" == "$A1" ]]'
eh "npm ci não mudou o package-lock.json" '[[ $(sha256sum package-lock.json | cut -d" " -f1) == "$SHA" ]]'
eh "regras do app" 'npm run testar'
eh "versões e buscadores" 'npx tsx testes/nuvem/montagem.teste.ts'; eh "roteiro da AWS, com AWS de mentira" 'bash testes/nuvem/roteiro.sh'
eh "montagem da demonstração" 'rm -rf dist && npm run build && [[ -f dist/index.html && ! -f dist/robots.txt ]] && ! grep -q "name=\"robots\"" dist/index.html'
export AMPLIFY_BACKEND_URL=https://servidor.exemplo AMPLIFY_BACKEND_PUBLISHABLE_KEY=chave-de-mentira
eh "montagem do Amplify, com o SDK oficial" 'rm -rf dist && npx vite build --config vite.amplify.config.ts && grep -rqF "$AMPLIFY_BACKEND_URL" dist/assets'
eh "montagem do Amplify sai com noindex e robots.txt" 'grep -q "<meta name=\"robots\" content=\"noindex" dist/index.html && grep -q "Disallow: /\*.jpg" dist/robots.txt'
echo "-- falhas conhecidas nos pacotes (informativo)"; npm audit 2>&1 | tail -12
rm -rf dist; [[ $RUIM == 0 ]] && echo "PACOTES: tudo passou" || { echo "PACOTES: houve falha"; exit 1; }
