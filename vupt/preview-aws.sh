#!/usr/bin/env bash
# Cria ou atualiza SÓ o ambiente de teste (preview) do VUPT. Rode no AWS CloudShell. Pode rodar de novo.
# Não toca em produção, domínio, S3, integrações nem em outros projetos.
# --retomar: continua um app "vupt" que um envio anterior deixou pela metade. Confira antes, no console, que ele é seu.
set -uo pipefail
CONTA=499247984592; MARCA=~/.vupt-preview; LOG_BANCO=10; LOG_DIAS=7; ATE=2026-12-15; SDK=1.0.0; export AWS_REGION=us-east-1 AWS_DEFAULT_REGION=us-east-1 AWS_PAGER="" AWS_AMPLIFY_TELEMETRY=0 CI=true
cd "$(dirname "$0")"; REL=~/vupt-preview.txt; : > "$REL"; T=$(mktemp -d); A=""; B=""
diz() { echo "$*" | tee -a "$REL"; }; para() { diz "PAROU: $*"; exit 1; }
limpa() { for e in $A $B; do aws amplifygen3 backend user delete --app vupt --env preview --email "$e" --yes >/dev/null 2>&1 && diz "conta de teste apagada: $e" || diz "ATENÇÃO: apague a conta de teste $e"; done; rm -rf "$T"; }; trap limpa EXIT
# Banco: 10% das linhas (erros, consultas de 1 s ou mais e mudanças de estrutura). Acessos: 0 explícito, porque sem ele este comando os liga em 5%.
registros() { aws amplifygen3 logs-config edit --app vupt --env preview --database-log-cwl-sampling-rate "$LOG_BANCO" --access-log-cwl-sampling-rate 0 >"$T/logs.txt" 2>&1 && diz "registros: banco em $LOG_BANCO%, acessos desligados" || diz "ATENÇÃO: não consegui reduzir os registros, que podem estar em 100%: $(tail -2 "$T/logs.txt")"; }
prazo() { local g n=0; for g in $(aws logs describe-log-groups --log-group-name-prefix /aws/amplifygen3/vupt/preview/ --query 'logGroups[].logGroupName' --output text 2>/dev/null); do [[ $g == /aws/amplifygen3/vupt/preview/* ]] || continue; aws logs put-retention-policy --log-group-name "$g" --retention-in-days "$LOG_DIAS" && n=$((n+1)) && diz "registros guardados por $LOG_DIAS dias: $g"; done; [[ $n -gt 0 ]] || diz "ATENÇÃO: nenhum grupo de registros apareceu ainda. Rode de novo mais tarde para aplicar o prazo de $LOG_DIAS dias"; }

diz "== 1. Conferências (nada é criado aqui)"
QUEM=$(aws sts get-caller-identity --query '[Account,Arn]' --output text) || para "sem acesso à AWS"
[[ $QUEM == $CONTA* ]] || para "conta errada: $QUEM"; [[ $QUEM != *:root ]] || para "você está como root. Entre com o usuário administrador"
[[ $(git rev-parse --abbrev-ref HEAD) == vupt-amplify ]] || para "a branch não é vupt-amplify"; [[ -z $(git status --porcelain) ]] || para "há arquivos alterados nesta pasta"
diz "identidade: ${QUEM#*[[:space:]]} | região: $AWS_REGION | commit: $(git rev-parse --short HEAD)"
if ! aws amplifygen3 help >/dev/null 2>&1; then
  diz "a AWS CLI daqui é antiga; instalando a atual na sua pasta"
  (cd "$T" && curl -fsS https://awscli.amazonaws.com/awscli-exe-linux-x86_64.zip -o c.zip && unzip -q c.zip && ./aws/install -i "$HOME/aws-cli" -b "$HOME/bin" --update >/dev/null) || para "não consegui instalar a AWS CLI"
  export PATH="$HOME/bin:$PATH"; hash -r; aws amplifygen3 help >/dev/null 2>&1 || para "a AWS CLI atual não tem o comando amplifygen3"
fi
aws --version | tee -a "$REL"
LISTA=$(aws amplifygen3 app list --output json 2>&1) || para "o Amplify não respondeu: $LISTA"
if grep -q '"vupt"' <<<"$LISTA"; then
  if [[ -f $MARCA ]]; then diz "o app vupt já existe, com envio confirmado por este roteiro: vou só atualizar o preview"
  elif [[ ${1:-} == --retomar ]]; then diz "o app vupt já existe sem envio confirmado: continuando, a seu pedido"
  else para "já existe um app chamado vupt sem envio confirmado por este roteiro. Se for de uma tentativa sua que não terminou, rode de novo com --retomar"; fi
else rm -f "$MARCA"; fi

diz "== 2. Criando o ambiente de teste (na primeira vez o banco pode levar até 15 minutos)"
aws amplifygen3 deploy --env preview --logs 2>&1 | tee "$T/deploy.txt"; S=${PIPESTATUS[0]}
grep -E "Visit:|Monitor:|Deployment ID|DeploymentID|igrations|Warning|rror|ailed|answers|did not answer" "$T/deploy.txt" >> "$REL"
registros # também se o envio falhou: o app pode ter ficado criado, com os registros em 100%
[[ $S == 0 ]] || para "o envio falhou (código $S). O motivo está acima. Se o app chegou a ser criado, corrija e rode com --retomar"
aws amplifygen3 app get --app vupt >/dev/null 2>&1 || para "o envio terminou, mas não consegui confirmar o app"
echo "$(date -u +%FT%TZ) $(git rev-parse --short HEAD)" > "$MARCA"; diz "envio confirmado e marcado"

diz "== 3. O que ficou criado"
aws amplifygen3 app get --app vupt 2>&1 | tee -a "$REL"
aws amplifygen3 env get --app vupt --env preview 2>&1 | tee -a "$REL"
diz "-- produção (tem de estar sem nenhuma publicação)"; aws amplifygen3 deployment list --app vupt --env production 2>&1 | tee -a "$REL"
diz "-- migrações"; aws amplifygen3 migration list --app vupt --env preview 2>&1 | tee -a "$REL"
diz "-- registros"; aws amplifygen3 logs-config get --app vupt --env preview 2>&1 | tee -a "$REL"

diz "== 4. Testes no ambiente de verdade"
diz "-- revisão de segurança do banco"; aws amplifygen3 db lint --app vupt --env preview --schema public,privado --level warning 2>&1 | tee -a "$REL"
D=$(aws amplifygen3 deployment get --app vupt --env preview --output json); v() { jq -r --arg k "$1" '[.. | objects | select(.Key? == $k) | .Value][0] // empty' <<<"$D"; }
export AMPLIFY_BACKEND_URL=$(v AMPLIFY_BACKEND_URL) AMPLIFY_BACKEND_PUBLISHABLE_KEY=$(v AMPLIFY_BACKEND_PUBLISHABLE_KEY); [[ -n $AMPLIFY_BACKEND_URL && -n $AMPLIFY_BACKEND_PUBLISHABLE_KEY ]] || para "não achei o endereço do servidor"
diz "servidor: $AMPLIFY_BACKEND_URL | saúde: $(curl -s -o /dev/null -w '%{http_code}' "$AMPLIFY_BACKEND_URL/health")"
SITE=$(grep -oE 'https://[^ ]+amplify\.app[^ ]*' "$T/deploy.txt" | head -1); if [[ -n $SITE ]]; then diz "site: $SITE | abre: $(curl -s -o "$T/i.html" -w '%{http_code}' "$SITE")"; N=0; for j in $(grep -oE '/assets/[^"]+\.js' "$T/i.html"); do curl -s "${SITE%/}$j" | grep -qF "$AMPLIFY_BACKEND_URL" && N=1; done; [[ $N == 1 ]] && diz "ok  o site está ligado ao servidor de teste" || diz "✗   o site não tem o endereço do servidor"
  grep -qiE '<meta name="robots" content="noindex' "$T/i.html" && diz "ok  o site pede para não aparecer nas buscas" || diz "✗   o site pode aparecer nas buscas"; fi
export TESTE_SENHA=$(openssl rand -hex 16); R=$(openssl rand -hex 4)
for x in a b; do e="vupt-teste-$x-$R@example.com"; if printf %s "$TESTE_SENHA" | aws amplifygen3 backend user create --app vupt --env preview --email "$e" --email-verified >/dev/null 2>"$T/u.txt"; then [[ $x == a ]] && A=$e || B=$e; else para "não consegui criar a conta de teste: $(cat "$T/u.txt")"; fi; done
cp testes/nuvem/preview.mjs "$T/"; (cd "$T" && npm init -y >/dev/null && npm install --silent --no-audit --no-fund --before="$ATE" node@24 "@aws-amplifygen3/backend-client-js@$SDK" >"$T/npm.txt" 2>&1) || para "npm falhou: $(tail -3 "$T/npm.txt")"
(cd "$T" && TESTE_A=$A TESTE_B=$B ./node_modules/.bin/node preview.mjs --nao-e-producao) 2>&1 | tee -a "$REL"; [[ ${PIPESTATUS[0]} == 0 ]] && diz "TESTES: todos passaram" || diz "TESTES: houve falha, veja acima"
diz "-- prazo dos registros"; prazo
diz "== FIM. Uma cópia deste resultado está em ~/vupt-preview.txt"
