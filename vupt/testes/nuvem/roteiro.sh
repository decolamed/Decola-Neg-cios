#!/usr/bin/env bash
# Prova o preview-aws.sh com uma AWS de mentira. Não acessa a internet nem a conta. `bash testes/nuvem/roteiro.sh`
set -uo pipefail
AQUI=$(cd "$(dirname "$0")/../.." && pwd); Z=$(mktemp -d); trap 'rm -rf "$Z"' EXIT; RUIM=0; N=0
mkdir -p "$Z/bin" "$Z/repo"; cp -r "$AQUI" "$Z/repo/vupt"; rm -rf "$Z/repo/vupt/node_modules" "$Z/repo/vupt/dist"
(cd "$Z/repo" && git init -q -b vupt-amplify && git add -A && git -c user.name=t -c user.email=t@t -c commit.gpgsign=false commit -qm t)

cat > "$Z/bin/aws" <<'F'
#!/usr/bin/env bash
echo "$*" >> "$E/chamadas"; a="$*"; tem() { [[ -f $E/$1 ]]; }
case "$a" in
  "sts get-caller-identity"*) printf '%s\n' "${QUEM:-499247984592	arn:aws:iam::499247984592:user/claude-admin.}";;
  --version) echo "aws-cli/de-mentira";;
  "amplifygen3 help") ;;
  "amplifygen3 app list"*) tem app && echo '[{"Name":"vupt"}]' || echo '[]';;
  "amplifygen3 deploy "*) touch "$E/app"; tem deploy-falha && { echo "Deployment failed"; exit 1; }; echo "Visit: https://preview-ab12--vupt.amplify.app";;
  "amplifygen3 app get"*) tem get-falha && exit 1; echo "vupt READY";;
  "amplifygen3 logs-config edit"*) tem log-falha && { echo "rejected" >&2; exit 1; };;
  "logs describe-log-groups"*) tem sem-grupo || printf '/aws/amplifygen3/vupt/preview/database-logs\t/aws/amplifygen3/vupt/production/x\n';;
  "logs put-retention-policy"*) ;;
  "amplifygen3 deployment get"*) echo '{"V":[{"Key":"AMPLIFY_BACKEND_URL","Value":"https://srv.exemplo"},{"Key":"AMPLIFY_BACKEND_PUBLISHABLE_KEY","Value":"pk"}]}';;
  "amplifygen3 backend user create"*) cat >/dev/null;;
esac
exit 0
F
cat > "$Z/bin/curl" <<'F'
#!/usr/bin/env bash
o=""; for ((i=1;i<=$#;i++)); do [[ ${!i} == -o ]] && { j=$((i+1)); o=${!j}; }; done; u="${@: -1}"
case "$u" in */assets/*) echo 'x="https://srv.exemplo"';; *amplify.app*) { [[ -f $E/indexavel ]] || echo '<meta name="robots" content="noindex, nofollow">'; echo '<script src="/assets/a.js"></script>'; } > "$o"; printf 200;; *) printf 200;; esac
F
cat > "$Z/bin/npm" <<'F'
#!/usr/bin/env bash
echo "npm $*" >> "$E/chamadas"; mkdir -p node_modules/.bin; printf '#!/bin/sh\necho "ok  prova"\n' > node_modules/.bin/node; chmod +x node_modules/.bin/node
F
chmod +x "$Z/bin/"*
novo() { export E="$Z/e$RANDOM$RANDOM" HOME="$Z/h$RANDOM$RANDOM"; mkdir -p "$E" "$HOME"; unset QUEM; }
roda() { : > "$E/chamadas"; SAIDA=$(PATH="$Z/bin:$PATH" bash "$Z/repo/vupt/preview-aws.sh" "$@" 2>&1); COD=$?; echo "$(cat "$E/chamadas")" >> "$Z/todas"; }
eh() { N=$((N+1)); if eval "$2"; then echo "ok  $1"; else echo "✗   $1"; RUIM=$((RUIM+1)); echo "$SAIDA" | tail -8 | sed 's/^/      /'; fi; }
fez() { grep -qE -- "$1" "$E/chamadas"; }; disse() { grep -qF -- "$1" <<<"$SAIDA"; }; marca() { [[ -f $HOME/.vupt-preview ]]; }

novo; export QUEM=$'499247984592\tarn:aws:iam::499247984592:root'; roda; eh "root: para sem enviar" '[[ $COD == 1 ]] && ! fez "amplifygen3" && ! marca'
novo; export QUEM=$'111111111111\tarn:aws:iam::111111111111:user/x'; roda; eh "outra conta: para sem enviar" '[[ $COD == 1 ]] && ! fez "amplifygen3" && ! marca'
novo; touch "$E/app"; roda; eh "app vupt de outra origem: para sem enviar nem marcar" '[[ $COD == 1 ]] && ! fez "amplifygen3 deploy|logs-config edit" && ! marca'
novo; touch "$E/deploy-falha"; roda
eh "envio que falha: não marca" '[[ $COD == 1 ]] && fez "amplifygen3 deploy" && ! marca'
eh "envio que falha: ainda assim reduz os registros" 'fez "logs-config edit"'
eh "envio que falha: não segue para os testes" '! fez "user create"'
rm "$E/deploy-falha"; roda; eh "depois da falha: não continua sozinho e ensina a retomar" '[[ $COD == 1 ]] && ! fez "amplifygen3 deploy" && disse "--retomar" && ! marca'
roda --retomar; eh "com --retomar: envia e marca" '[[ $COD == 0 ]] && fez "amplifygen3 deploy" && marca'
roda; eh "de novo: só atualiza, sem --retomar" '[[ $COD == 0 ]] && disse "envio confirmado por este roteiro" && marca'
novo; touch "$E/get-falha"; roda; eh "envio sem confirmação do app: não marca" '[[ $COD == 1 ]] && ! marca'
novo; echo velha > "$HOME/.vupt-preview"; touch "$E/deploy-falha"; roda; eh "marca velha de app apagado não vale mais" '! marca'

novo; roda; eh "primeira vez: termina bem e marca data e commit" '[[ $COD == 0 ]] && disse "TESTES: todos passaram" && grep -qE "^20[0-9-]+T.*Z [0-9a-f]{7,}$" "$HOME/.vupt-preview"'
eh "um envio só, e no preview" '[[ $(grep -c "amplifygen3 deploy " "$E/chamadas") == 1 ]] && fez "^amplifygen3 deploy --env preview --logs$"'
eh "registros: banco 10%, acessos 0" 'fez "^amplifygen3 logs-config edit --app vupt --env preview --database-log-cwl-sampling-rate 10 --access-log-cwl-sampling-rate 0$"'
eh "registros guardados 7 dias, só os do preview" 'fez "put-retention-policy --log-group-name /aws/amplifygen3/vupt/preview/database-logs --retention-in-days 7" && ! fez "put-retention-policy.*production"'
eh "teste instala versões presas" 'fez "^npm install .*--before=[0-9-]{10} node@24 @aws-amplifygen3/backend-client-js@[0-9.]+$"'
eh "confere o noindex no site publicado" 'disse "ok  o site pede para não aparecer nas buscas"'
eh "apaga as duas contas de teste" '[[ $(grep -c "user delete" "$E/chamadas") == 2 ]]'
novo; touch "$E/indexavel" "$E/log-falha" "$E/sem-grupo"; roda; eh "avisa se o site ficar indexável" 'disse "✗   o site pode aparecer nas buscas"'
eh "avisa se não conseguir reduzir os registros" 'disse "ATENÇÃO: não consegui reduzir os registros"'
eh "avisa se ainda não houver grupo de registros" 'disse "nenhum grupo de registros apareceu"'
eh "em nenhum caso escreve em produção, apaga app, cria S3 ou domínio" '! grep -E "production" "$Z/todas" | grep -qvE "^amplifygen3 deployment list " && ! grep -qE -- "allow-destroy|managed-bucket|s3-|domain|app edit|env edit|branch delete|env delete|app delete" "$Z/todas"'
echo; echo "$((N-RUIM)) de $N passaram"; [[ $RUIM == 0 ]]
