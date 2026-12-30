# VUPT no AWS Amplify Gen 3

Preparado para revisão. **Nada foi criado na AWS.**

O mesmo código monta dois apps:

- **Demonstração** (`npm run build`, o da Vercel): sem servidor, dados no aparelho, como sempre foi.
- **Com servidor** (`vite.amplify.config.ts`, o do Amplify): login, banco, fila offline e sincronização.

## O que há aqui

| Arquivo | Para quê |
|---|---|
| `amplify.jsonc` | Montagem do site e login (e-mail e senha, com confirmação do e-mail) |
| `vite.amplify.config.ts` | A mesma montagem do app, com o endereço do servidor |
| `sem-busca.ts` | Pede aos buscadores que não mostrem o site do Amplify |
| `migrations/` | Tabelas, isolamento, regras de pedido, loja, plano, sincronização e ficha dos arquivos |
| `src/nucleo.ts` | As regras. Com servidor, cada uma também anota a ação equivalente (`nota`) |
| `src/nuvem/ponte.ts` | Linhas do banco viram o estado das telas; o que mudou vira ação |
| `src/nuvem/sincronia.ts`, `cofre.ts` | Fila, envio sem repetição, cópia local em IndexedDB |
| `src/nuvem/sdk.ts` | Porta fechada na demonstração. O Amplify a troca por `sdk.amplify.ts` |
| `src/telas/conta.tsx` | Entrar, criar conta, trocar senha, convite e pendências |
| `public/sw.js` | Abre o app sem internet, só com servidor |
| `testes/nuvem/` | Testes do banco, da disputa simultânea e da fila |

## Testar

Precisa de um Postgres 16 vazio chamado `vupt_teste`. `base-de-teste.sql` imita o login do Amplify e nunca vai para `migrations/`.

```bash
psql -d vupt_teste -f testes/nuvem/base-de-teste.sql
for f in migrations/*.sql; do psql -1 -v ON_ERROR_STOP=1 -d vupt_teste -f "$f"; done
psql -d vupt_teste -f testes/nuvem/isolamento.sql
bash testes/nuvem/disputa.sh
npx esbuild testes/nuvem/sincronia.teste.ts --bundle --platform=node --format=esm --outfile=/tmp/s.mjs && node /tmp/s.mjs
```

As versões, a proteção contra buscadores e o roteiro da AWS (com uma AWS de mentira, sem acesso à conta):

```bash
npx tsx testes/nuvem/montagem.teste.ts
bash testes/nuvem/roteiro.sh
```

O app inteiro no navegador (`testes/nuvem/app.py`, com Playwright) precisa de uma montagem em que `src/nuvem/sdk.ts` é trocado por `testes/nuvem/sdk.teste.ts`, e de `testes/nuvem/servidor.mjs`, que imita o login e a API do Amplify:

```bash
PASTA=<montagem> node testes/nuvem/servidor.mjs &
python3 testes/nuvem/app.py
```

### Contra o Amplify de verdade

Depois do primeiro `preview`, com duas contas de teste (apague-as no fim):

```bash
for e in teste-a@SEU_DOMINIO teste-b@SEU_DOMINIO; do printf %s "$TESTE_SENHA" | aws amplifygen3 backend user create --env preview --email $e --email-verified; done
npm install --no-save @aws-amplifygen3/backend-client-js
node testes/nuvem/preview.mjs --nao-e-producao
```

## Subir para teste (só depois da revisão e com um usuário administrador, nunca root)

No AWS CloudShell, em `us-east-1`:

```bash
git clone -b vupt-amplify https://github.com/decolamed/decola-neg-cios vupt-teste && bash vupt-teste/vupt/preview-aws.sh
```

O roteiro confere conta, usuário, região e branch antes de criar qualquer coisa, envia só para `preview`, testa com duas contas descartáveis e as apaga. Para atualizar depois: `cd vupt-teste && git pull && bash vupt/preview-aws.sh`.

Se um envio parar no meio e deixar o app criado, o roteiro não continua sozinho: confira o app no console e rode `bash vupt/preview-aws.sh --retomar`.

`deploy -e production` só com autorização. Não use `--allow-destroy`: ele apaga o banco de todos os ambientes.

Se o repositório já for privado, o `git clone` pede acesso do GitHub no CloudShell.

O primeiro administrador entra à mão, depois de criar a conta no app e confirmar o e-mail:

```bash
aws amplifygen3 backend user get --env preview --email SEU_EMAIL --output json   # confira EmailVerified e copie o Id
aws amplifygen3 db query "insert into public.equipe_vupt(usuario, papel) values ('ID', 'admin')" --env preview
```

## Registros (logs)

O único gasto fora do plano. O Amplify liga os do banco em 100% e guarda para sempre. O roteiro baixa para 10%, guarda 7 dias e deixa os de acesso desligados, só no `preview`. Para investigar um erro, suba por um tempo:

```bash
aws amplifygen3 logs-config edit --app vupt --env preview --database-log-cwl-sampling-rate 100 --access-log-cwl-sampling-rate 0
```

Passe sempre os dois: sem o segundo, o comando liga os de acesso em 5%. O próximo envio pelo roteiro volta para 10%.

## Versões

`package.json` tem versões exatas e o `amplify.jsonc` instala com `--before=2026-12-15`, que impede o npm de pegar qualquer pacote publicado depois. Para atualizar, mude as versões e a data nos dois arquivos e em `ATE` e `SDK` no `preview-aws.sh`.

## Buscadores

Toda montagem do Amplify sai com `noindex` e um `robots.txt` que barra as imagens. As páginas ficam liberadas à leitura de propósito: se o robô não puder ler, não vê o `noindex`. Isso afasta buscadores, não pessoas: quem tem o endereço abre o site.

Quando a loja for aberta ao público, com autorização, libere só a produção:

```bash
aws amplifygen3 var set VUPT_INDEXAR sim --env production
```

## Como a duplicação é evitada

1. Cada pedido, venda, produto e endereço recebe o identificador no aparelho, antes de sair.
2. Cada ação leva um número próprio. O servidor guarda esse número com a resposta: se ele voltar, devolve a mesma resposta e não faz de novo.
3. Se a resposta se perde, o app pergunta de novo com o mesmo número.
4. Estoque viaja como soma ou subtração, nunca como total.
5. Só uma aba envia por vez, e toque repetido no mesmo botão é ignorado.
6. Edição de produto leva a versão. Se outro aparelho mudou antes, a pessoa escolhe em `/pendencias`.

## Fotos e documentos (plano, ainda não criado)

Um bucket S3 fechado ao público, com duas pastas:

- `publico/lojas/<loja>/<uso>/<id>.webp`: logo, capa, produto e vitrine, até 1 MB, servidos por endereço do próprio site.
- `privado/...`: documento, comprovante e foto de reclamação, até 5 MB, abertos por link que vence em 5 minutos.

Caminho do envio: o app reduz a foto no aparelho, chama `reservar_arquivo` (confere permissão, tipo, tamanho e espaço de 200 MB por loja), uma função de servidor assina o envio, o celular manda direto ao S3, e o servidor confere o tamanho e o tipo reais antes de `confirmar_arquivo`. Reserva sem envio vence em 1 hora. Foto de vitrine é apagada 7 dias depois.

Até lá, a foto escolhida fica só no aparelho de quem escolheu, e a vitrine só aceita texto ou produto.

Falta criar, com autorização: o bucket, a integração `s3` do Amplify, a função que assina e a regra de limpeza. Foto sem internet fica no aparelho e sobe antes do produto.

## O que o Amplify não tem

- **Tarefa agendada:** os prazos vencem quando alguém com o app aberto chama `relogio()`. O resultado usa a hora do prazo, então sai igual, mas o aviso de "faltam 5 minutos" só nasce com alguém conectado.
- **Atualização instantânea:** o app pergunta a cada 15 segundos com pedido andando ou loja aberta, a cada 60 no resto, e nada com a tela escondida.
- **Cabeçalhos do site:** o Amplify não aceita os do `vercel.json` em site estático. O de não indexar virou `sem-busca.ts`; o que proíbe abrir o site dentro de outro continua sem equivalente.
