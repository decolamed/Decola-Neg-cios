-- VUPT: tabelas. Dinheiro em centavos. Nada aqui guarda dados do Decola Negócios.
create schema privado;  -- funções e dados internos: a API de dados só atende o schema public

create function privado.toca() returns trigger language plpgsql set search_path = '' as $$
begin
  new.atualizado_em := clock_timestamp();
  -- vender não conta como edição: só mudança de cadastro sobe a versão
  if tg_op = 'UPDATE' and to_jsonb(new) ? 'versao' then
    new.versao := old.versao + (to_jsonb(new) - '{estoque,atualizado_em,versao}'::text[] is distinct from to_jsonb(old) - '{estoque,atualizado_em,versao}'::text[])::int;
  end if;
  return new;
end $$;

-- Valores de exemplo do app. Enquanto cobranca_ligada for false, nenhum mês é fechado e nenhuma loja sai do ar por falta de pagamento.
create table public.config (
  id boolean primary key default true check (id),
  mensalidade int not null default 3990, pct numeric(5,2) not null default 5,
  meses_gratis int not null default 2, vence_dia int not null default 10 check (vence_dia between 1 and 28), tolerancia int not null default 7,
  aceitar_min int not null default 15, pix_min int not null default 10, ignorados_dias int not null default 30,
  cobranca_ligada boolean not null default false, faixa text not null default ''
);
insert into public.config default values;

create table public.lugares (id text primary key, nome text not null, preco int not null default 0 check (preco >= 0), atende boolean not null default true);
insert into public.lugares values ('sede','Campo Formoso, cidade',600,true),('tiquara','Tiquara',1500,true),('pocos','Poços',1800,true),('lage','Lage dos Negros',0,false);
create table public.categorias (nome text primary key, ordem int not null default 0);
insert into public.categorias select n, o from unnest(array['Lanches','Mercado','Moda','Açaí e sucos','Eletrônicos','Papelaria','Construção','Farmácia','Padaria','Pet shop']) with ordinality x(n,o);

/* ---------- pessoas ---------- */
create table public.perfis (
  id text primary key default auth.uid() references auth."user"(id) on delete cascade,
  nome text not null check (length(nome) between 1 and 80), fone text not null default '' check (length(fone) <= 20),
  criado_em timestamptz not null default now(), atualizado_em timestamptz not null default now()
);
-- Quem trabalha na VUPT. O primeiro admin é criado à mão, por comando, nunca por migração.
create table public.equipe_vupt (
  usuario text primary key references auth."user"(id) on delete cascade,
  papel text not null check (papel in ('admin','atendimento','financeiro','coordenador')), ativo boolean not null default true, criado_em timestamptz not null default now()
);
create table public.entregadores (
  id uuid primary key default gen_random_uuid(), usuario text unique references auth."user"(id) on delete set null,
  nome text not null, placa text not null default '', fone text not null default '', pix text not null default '',
  situacao text not null default 'livre' check (situacao in ('livre','folga')), ativo boolean not null default true, atualizado_em timestamptz not null default now()
);

/* ---------- lojas ---------- */
create table public.lojas (
  id text primary key check (id ~ '^[a-z0-9][a-z0-9-]{1,39}$'),
  nome text not null check (length(nome) between 3 and 80), cat text not null references public.categorias(nome) on update cascade,
  arte text not null default '', c1 text not null default '', c2 text not null default '', logo text check (logo !~ '^data:'), capa text check (capa !~ '^data:'), -- fotos: só o endereço, nunca a imagem dentro do banco
  endereco text not null, fone text not null, sobre text not null default '', geo text check (geo is null or geo ~ '^-?[0-9.]+,-?[0-9.]+$'),
  horario jsonb not null check (jsonb_typeof(horario) = 'array' and jsonb_array_length(horario) = 7), -- domingo a sábado: {abre, fecha, on}
  entrega_vupt boolean not null default true, entrega_propria boolean not null default false, retirada boolean not null default true,
  entrega_preco int not null default 0 check (entrega_preco >= 0), minimo int not null default 0 check (minimo >= 0), previsao text not null default '',
  pagina jsonb not null default '{}', predio jsonb not null default '{}', montagem int default 0, -- vazio = montagem terminada; página própria e loja 3D
  aberta boolean not null default false,
  status text not null default 'ativa' check (status in ('ativa','pausada')), bloqueada boolean not null default false, fechada_ate timestamptz,
  desde timestamptz not null default now(), versao int not null default 1, atualizado_em timestamptz not null default now()
);
-- O que o público não pode ver.
create table public.lojas_privado (
  loja text primary key references public.lojas(id) on delete cascade,
  doc text not null, pix text not null, titular text not null, aceite_em timestamptz not null default now(),
  plano text not null default 'fixo' check (plano in ('fixo','porcentagem')), plano_novo text check (plano_novo in ('fixo','porcentagem')),
  cobranca_forma text check (cobranca_forma in ('cartao','pixauto')), gratis_ate timestamptz not null, apurado timestamptz not null, credito int not null default 0 check (credito >= 0),
  ignorados timestamptz[] not null default '{}', motivo_bloqueio text, apelo text, pausa_por text check (pausa_por in ('fatura','admin')), atualizado_em timestamptz not null default now()
);
create table public.membros (
  loja text not null references public.lojas(id) on delete cascade, usuario text not null references auth."user"(id) on delete cascade,
  papel text not null check (papel in ('dono','gerente','funcionario')), nome text not null, fone text not null default '',
  pode text[] not null default '{}' check (pode <@ array['pedidos','vender','desconto','cancelar','produtos','financeiro','loja','equipe']),
  ativo boolean not null default true, atualizado_em timestamptz not null default now(), primary key (loja, usuario)
);
create index membros_usuario on public.membros(usuario);
-- Só o resumo do código fica gravado. O link vai pelo WhatsApp e vale uma vez.
create table privado.convites (
  resumo text primary key, loja text references public.lojas(id) on delete cascade, papel text not null, pode text[] not null default '{}', nome text not null default '',
  entregador uuid references public.entregadores(id) on delete cascade, por text not null, vence timestamptz not null, usado_por text, usado_em timestamptz
);

/* ---------- produtos ---------- */
create table public.grupos (
  id uuid primary key default gen_random_uuid(), loja text not null references public.lojas(id) on delete cascade, nome text not null,
  min int not null default 0 check (min >= 0), max int not null default 1 check (max >= min), opcoes jsonb not null default '[]' check (jsonb_typeof(opcoes) = 'array'), -- [{nome, preco, ativo}]
  apagado_em timestamptz, versao int not null default 1, atualizado_em timestamptz not null default now()
);
create index grupos_loja on public.grupos(loja);
create table public.produtos (
  id uuid primary key default gen_random_uuid(), loja text not null references public.lojas(id) on delete cascade,
  nome text not null check (length(nome) between 1 and 120), descricao text not null default '', preco int not null check (preco >= 0), de int check (de >= 0),
  cat text not null default '', arte text not null default '', foto text check (foto !~ '^data:'), tom int, moto boolean not null default true, ativo boolean not null default true,
  estoque int, -- vazio = não controla. Pode ficar negativo só por venda feita sem internet, que a loja confere depois
  grupos jsonb not null default '[]', campos jsonb not null default '{}',
  apagado_em timestamptz, versao int not null default 1, atualizado_em timestamptz not null default now()
);
create index produtos_loja on public.produtos(loja);
create table public.variacoes (
  id uuid primary key default gen_random_uuid(), produto uuid not null references public.produtos(id) on delete cascade, loja text not null references public.lojas(id) on delete cascade,
  nome text not null, estoque int not null default 0, apagado_em timestamptz, atualizado_em timestamptz not null default now()
);
create index variacoes_produto on public.variacoes(produto); create index variacoes_loja on public.variacoes(loja);
create table public.produtos_internos (
  produto uuid primary key references public.produtos(id) on delete cascade, loja text not null references public.lojas(id) on delete cascade,
  minimo int not null default 0, codigo text, atualizado_em timestamptz not null default now()
);
create index produtos_internos_loja on public.produtos_internos(loja);

/* ---------- cliente ---------- */
create table public.enderecos (
  id uuid primary key default gen_random_uuid(), usuario text not null default auth.uid() references auth."user"(id) on delete cascade,
  nome text not null, rua text not null, ref text not null default '', lugar text not null references public.lugares(id), geo text,
  apagado_em timestamptz, atualizado_em timestamptz not null default now()
);
create index enderecos_usuario on public.enderecos(usuario);
create table public.favoritos (usuario text not null default auth.uid() references auth."user"(id) on delete cascade, loja text not null references public.lojas(id) on delete cascade, primary key (usuario, loja));
create index favoritos_loja on public.favoritos(loja);
create table public.cupons (
  id uuid primary key default gen_random_uuid(), loja text not null references public.lojas(id) on delete cascade, codigo text not null check (codigo = upper(trim(codigo)) and codigo <> ''),
  tipo text not null check (tipo in ('valor','pct')), valor int not null check (valor > 0 and (tipo = 'valor' or valor <= 100)), minimo int not null default 0, ate timestamptz not null,
  limite int not null default 100, usos int not null default 0, ativo boolean not null default true, publico boolean not null default true, atualizado_em timestamptz not null default now(), unique (loja, codigo)
);

/* ---------- plano ---------- */
create table public.faturas (
  id uuid primary key default gen_random_uuid(), loja text not null references public.lojas(id), plano text not null, de timestamptz not null, ate timestamptz not null,
  base int not null, pct numeric(5,2) not null, credito int not null default 0, valor int not null, pedidos int not null, vence timestamptz not null,
  status text not null check (status in ('aberta','paga','recusada','isenta')), paga_em timestamptz, como text, atualizado_em timestamptz not null default now(), unique (loja, de)
);

/* ---------- pedidos ---------- */
create sequence privado.num_pedido start 4600;
create table public.pedidos (
  id uuid primary key default gen_random_uuid(), num bigint not null default nextval('privado.num_pedido') unique,
  loja text not null references public.lojas(id), cliente text references auth."user"(id) on delete set null, nome text not null, fone text not null,
  itens jsonb not null, produtos int not null, desconto int not null default 0, cupom text, frete int not null default 0, total int not null check (total >= 0),
  modo text not null check (modo in ('vupt','propria','retirada')), endereco text, ref text, lugar text, geo text,
  pix_chave text not null, pix_titular text not null, -- cópia do momento da compra
  status text not null default 'aguardando_pix' check (status in ('aguardando_pix','aguardando_loja','preparo','pronto','caminho','concluido','recusado','ignorado','cancelado','pix_vencido')),
  t jsonb not null default '{}', prazo timestamptz not null, nao_achou timestamptz, insistiu boolean not null default false, lembrou boolean not null default false, cobrou boolean not null default false,
  concluido_em timestamptz, motivo text, fatura uuid references public.faturas(id), nota int check (nota between 1 and 5), comentario text, resposta_loja text, pelo_link boolean not null default false,
  criado_em timestamptz not null default now(), atualizado_em timestamptz not null default now()
);
create index pedidos_loja on public.pedidos(loja, criado_em desc); create index pedidos_cliente on public.pedidos(cliente); create index pedidos_mudou on public.pedidos(atualizado_em);
create index pedidos_prazo on public.pedidos(prazo) where status in ('aguardando_pix','aguardando_loja'); create index pedidos_fatura on public.pedidos(fatura);
-- O código do balcão fica à parte: a loja nunca consegue ler, só conferir.
create table public.pedido_codigos (pedido uuid primary key references public.pedidos(id) on delete cascade, cliente text not null, codigo text not null);
create table public.corridas (
  pedido uuid primary key references public.pedidos(id) on delete cascade, loja text not null references public.lojas(id), st text not null default 'pedida' check (st in ('pedida','aceita','paga','recebida')),
  em timestamptz not null default now(), origem text not null, destino text not null, frete int not null, -- sem nome, rua ou telefone do cliente
  entregador uuid references public.entregadores(id), entregador_nome text, entregador_fone text, pix_chave text, recusas uuid[] not null default '{}',
  nao_caiu boolean not null default false, coord boolean not null default false, enviada timestamptz, atualizado_em timestamptz not null default now()
);
create index corridas_loja on public.corridas(loja); create index corridas_entregador on public.corridas(entregador);
create table public.devolucoes (
  pedido uuid primary key references public.pedidos(id) on delete cascade, loja text not null references public.lojas(id), valor int not null check (valor > 0), motivo text not null,
  quem text not null check (quem in ('Loja','Entregador')), em timestamptz not null default now(), status text not null default 'pendente' check (status in ('pendente','feita','confirmada')),
  feita_em timestamptz, nao_caiu boolean not null default false, atualizado_em timestamptz not null default now()
);
create index devolucoes_loja on public.devolucoes(loja);
create table public.reclamacoes (
  pedido uuid primary key references public.pedidos(id) on delete cascade, loja text not null references public.lojas(id), motivo text not null, texto text not null default '', valor int not null check (valor > 0),
  em timestamptz not null default now(), status text not null default 'aberta' check (status in ('aberta','resolvida')), resposta text, decisao text, devolvido int, responsavel text, atualizado_em timestamptz not null default now()
);
create index reclamacoes_loja on public.reclamacoes(loja);
create table public.ocorrencias (
  id uuid primary key default gen_random_uuid(), pedido uuid not null references public.pedidos(id) on delete cascade, loja text not null references public.lojas(id), motivo text not null, texto text not null default '',
  em timestamptz not null default now(), status text not null default 'aberta' check (status in ('aberta','resolvida')), decisao text, atualizado_em timestamptz not null default now()
);
create unique index ocorrencias_uma_aberta on public.ocorrencias(pedido) where status = 'aberta'; create index ocorrencias_loja on public.ocorrencias(loja);

/* ---------- balcão, caixa e vitrine ---------- */
create sequence privado.num_venda start 800;
create table public.vendas (
  id uuid primary key default gen_random_uuid(), num bigint not null default nextval('privado.num_venda') unique, loja text not null references public.lojas(id), itens jsonb not null,
  bruto int not null, desconto int not null default 0, total int not null check (total >= 0), pag text not null, por text not null, por_nome text not null, cliente text,
  em timestamptz not null, offline boolean not null default false, conferir text, -- o que a loja precisa olhar depois de uma venda feita sem internet
  cancel_status text check (cancel_status in ('pedido','aprovado','negado')), cancel_motivo text, cancel_por text, atualizado_em timestamptz not null default now()
);
create index vendas_loja on public.vendas(loja, em desc);
create table public.lancamentos (
  id uuid primary key default gen_random_uuid(), loja text not null references public.lojas(id) on delete cascade, tipo text not null check (tipo in ('entrada','saida')), descricao text not null, valor int not null check (valor > 0),
  em timestamptz not null default now(), apagado_em timestamptz, atualizado_em timestamptz not null default now()
);
create index lancamentos_loja on public.lancamentos(loja, em desc);
create table public.vitrines (
  id uuid primary key default gen_random_uuid(), loja text not null references public.lojas(id) on delete cascade, foto text check (foto !~ '^data:'), arte text, fundo text not null default '', texto text not null default '', tx jsonb,
  produto uuid references public.produtos(id) on delete set null, em timestamptz not null default now(), apagado_em timestamptz, atualizado_em timestamptz not null default now()
);
create index vitrines_loja on public.vitrines(loja, em desc); create index vitrines_produto on public.vitrines(produto);
create table privado.vitrine_vistas (vitrine uuid not null references public.vitrines(id) on delete cascade, usuario text not null, tocou boolean not null default false, primary key (vitrine, usuario));
create table public.denuncias (id uuid primary key default gen_random_uuid(), vitrine uuid not null references public.vitrines(id) on delete cascade, usuario text not null, motivo text not null, em timestamptz not null default now(), resolvida boolean not null default false, unique (vitrine, usuario));

/* ---------- avisos, registro, arquivos e sincronização ---------- */
create table public.avisos (
  id uuid primary key default gen_random_uuid(), usuario text references auth."user"(id) on delete cascade, loja text references public.lojas(id) on delete cascade, area text check (area in ('admin','entregas')),
  titulo text not null, texto text not null, link text not null, em timestamptz not null default now(), lido boolean not null default false, atualizado_em timestamptz not null default now(),
  check (num_nonnulls(usuario, loja, area) = 1)
);
create index avisos_usuario on public.avisos(usuario, em desc); create index avisos_loja on public.avisos(loja, em desc); create index avisos_area on public.avisos(area, em desc);
create table public.registro (id bigint generated always as identity primary key, em timestamptz not null default now(), usuario text, quem text not null, oque text not null, onde text not null);
-- Só a ficha do arquivo. A foto em si vai para o S3 quando ele for autorizado.
create table public.arquivos (
  chave text primary key, loja text references public.lojas(id), usuario text not null, uso text not null, publico boolean not null, tipo text not null, tamanho int not null check (tamanho > 0),
  status text not null default 'reservado' check (status in ('reservado','pronto','apagado')), em timestamptz not null default now()
);
create index arquivos_loja on public.arquivos(loja); create index arquivos_usuario on public.arquivos(usuario);
-- Cada ação tem um número próprio: se o celular mandar duas vezes, vale uma.
create table privado.operacoes (id uuid primary key, usuario text not null, nome text not null, resultado jsonb, em timestamptz not null default now());

do $$ declare r record; begin
  for r in select table_name n from information_schema.columns where table_schema = 'public' and column_name = 'atualizado_em' loop
    execute format('create trigger toca before insert or update on public.%I for each row execute function privado.toca()', r.n);
  end loop;
end $$;
