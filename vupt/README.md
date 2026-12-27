# VUPT

App do VUPT: compra (`/`), gestão da loja (`/g`), entregas (`/e`), administração (`/a`) e página de cada loja (`/l/endereco`).

Esta versão é uma demonstração. Pagamentos, saques e entregas são simulados e os dados ficam só no navegador (`localStorage`). Ela não usa o banco do Decola Negócios.

- `src/nucleo.ts`: regras de dinheiro, pedidos, bloqueio e saque, sem tela. É a parte que vai para o servidor.
- `src/estado.ts`: guarda o estado e sincroniza abas. É aqui que o banco entra depois.
- `src/exemplo.ts`: lojas e pessoas fictícias.
- `src/cidade/motor.js`: a cidade 3D, em WebGL 2.

`npm install`, `npm run dev`, `npm run testar`, `npm run build`.
