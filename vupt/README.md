# VUPT

App do VUPT: compra (`/`), gestão da loja (`/g`), coordenação (`/e`), entregador (`/t`), administração (`/a`) e página de cada loja (`/l/endereco`).

Esta versão é uma demonstração. O Pix entre cliente, loja e entregador só vale de verdade com uma chave real; a cobrança do plano e as entregas são simuladas e os dados ficam só no navegador (`localStorage`). Ela não usa o banco do Decola Negócios.

- `src/nucleo.ts`: regras de pedido, Pix direto, frete, planos, faturas, devolução, bloqueio e vitrine, sem tela. É a parte que vai para o servidor.
- `src/estado.ts`: guarda o estado e sincroniza abas. É aqui que o banco entra depois.
- `src/exemplo.ts`: lojas e pessoas fictícias.
- `src/cidade/motor.js`: a cidade 3D, em WebGL 2.

`npm install`, `npm run dev`, `npm run testar`, `npm run build`.
