# VUPT no AWS Amplify Gen 3

Preparado para revisão. **Nada foi criado na AWS** e as telas do app ainda usam os dados do aparelho.

## O que há aqui

| Arquivo | Para quê |
|---|---|
| `amplify.jsonc` | Montagem do site e login (e-mail e senha, com confirmação do e-mail) |
| `vite.amplify.config.ts` | A mesma montagem do app, com o endereço do servidor |
| `migrations/` | Tabelas, isolamento, regras de pedido, loja, plano, sincronização e ficha dos arquivos |
| `src/nuvem/` | Fila offline, cópia local e sincronização. Nenhuma tela usa ainda |
| `public/sw.js` | Abre o app sem internet. Só funciona depois de chamar `ligaOffline()` |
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

## Subir para teste (só depois da revisão e com um usuário administrador, nunca root)

No AWS CloudShell:

```bash
aws sts get-caller-identity          # não pode terminar em :root
git clone --branch vupt-amplify https://github.com/decolamed/decola-neg-cios && cd decola-neg-cios/vupt
aws amplifygen3 app get --app vupt   # tem de responder que não existe
aws amplifygen3 deploy               # cria o app e o banco no ambiente preview
aws amplifygen3 db lint --env preview
```

`deploy -e production` só com autorização. Não use `--allow-destroy`: ele apaga o banco de todos os ambientes.

O primeiro administrador entra à mão, depois de criar a conta no app e confirmar o e-mail:

```bash
aws amplifygen3 backend user get --env preview --email SEU_EMAIL --output json   # confira EmailVerified e copie o Id
aws amplifygen3 db query "insert into public.equipe_vupt(usuario, papel) values ('ID', 'admin')" --env preview
```

## Ligar as telas (próxima etapa)

```bash
npm install @aws-amplifygen3/backend-client-js
```

```ts
const backend = createClient(import.meta.env.AMPLIFY_BACKEND_URL, import.meta.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY);
const nuvem = criaNuvem({ rede: (fn, args) => backend.rpc(fn, args), cofre: await cofreAparelho(), usuario: () => idDaSessao });
```

Pontos a cuidar: carregar o login antes da primeira sincronização; trocar cada ação de `src/nucleo.ts` pela função do servidor de mesmo sentido; os dados de exemplo do aparelho não sobem para o banco.

## Fotos e documentos (plano, ainda não criado)

Um bucket S3 fechado ao público, com duas pastas:

- `publico/lojas/<loja>/<uso>/<id>.webp`: logo, capa, produto e vitrine, até 1 MB, servidos por endereço do próprio site.
- `privado/...`: documento, comprovante e foto de reclamação, até 5 MB, abertos por link que vence em 5 minutos.

Caminho do envio: o app reduz a foto no aparelho, chama `reservar_arquivo` (confere permissão, tipo, tamanho e espaço de 200 MB por loja), uma função de servidor assina o envio, o celular manda direto ao S3, e o servidor confere o tamanho e o tipo reais antes de `confirmar_arquivo`. Reserva sem envio vence em 1 hora. Foto de vitrine é apagada 7 dias depois.

Falta criar, com autorização: o bucket, a integração `s3` do Amplify, a função que assina e a regra de limpeza. Foto sem internet fica no aparelho e sobe antes do produto.

## O que o Amplify não tem

- **Tarefa agendada:** os prazos vencem quando alguém com o app aberto chama `relogio()`. O resultado usa a hora do prazo, então sai igual, mas o aviso de "faltam 5 minutos" só nasce com alguém conectado.
- **Atualização instantânea:** o app pergunta de tempos em tempos.
- **Cabeçalhos do site:** `vercel.json` manda o Google não indexar e proíbe abrir o site dentro de outro. O Amplify não aceita essa configuração em site estático.
