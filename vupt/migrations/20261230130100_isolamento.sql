-- Quem vê e quem muda o quê. A regra vale no banco: nem um app adulterado lê a loja dos outros.
-- As funções abaixo respondem só sobre quem está chamando.
create function privado.vupt(papeis text[]) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.equipe_vupt e where e.usuario = auth.uid() and e.ativo and e.papel = any(papeis)) $$;
-- Lojas em que a pessoa trabalha e tem a permissão. '' = basta trabalhar lá. 'dono' = só o dono.
create function privado.lojas_com(o text) returns setof text language sql stable security definer set search_path = '' as
$$ select m.loja from public.membros m where m.usuario = auth.uid() and m.ativo and (m.papel = 'dono' or (o <> 'dono' and (o = '' or m.papel = 'gerente' or o = any(m.pode)))) $$;
create function privado.meu_entregador() returns uuid language sql stable security definer set search_path = '' as
$$ select e.id from public.entregadores e where e.usuario = auth.uid() and e.ativo $$;
create function privado.entregador_livre() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.entregadores e where e.usuario = auth.uid() and e.ativo and e.situacao = 'livre') $$;
-- Pedidos que o entregador ainda precisa ver. Um dia depois de encerrado, o endereço e o telefone do cliente somem para ele.
create function privado.pedidos_que_levo() returns setof uuid language sql stable security definer set search_path = '' as
$$ select c.pedido from public.corridas c join public.pedidos p on p.id = c.pedido join public.entregadores e on e.id = c.entregador
   where e.usuario = auth.uid() and e.ativo and (p.status in ('preparo','pronto','caminho') or p.atualizado_em > now() - interval '1 day') $$;
create function privado.meus_pedidos() returns setof uuid language sql stable security definer set search_path = '' as
$$ select p.id from public.pedidos p where p.cliente = auth.uid() $$;
create function privado.loja_no_ar(l text) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.lojas x where x.id = l and x.status = 'ativa' and not x.bloqueada) $$;

grant usage on schema privado to anon, authenticated;
revoke execute on all functions in schema privado from public, anon, authenticated;
grant execute on function privado.vupt(text[]), privado.lojas_com(text), privado.meu_entregador(), privado.entregador_livre(), privado.pedidos_que_levo(), privado.meus_pedidos(), privado.loja_no_ar(text) to authenticated;
grant execute on function privado.loja_no_ar(text) to anon;

do $$ declare r record; begin
  for r in select tablename t from pg_catalog.pg_tables where schemaname in ('public','privado') and tablename in (
    'config','lugares','categorias','perfis','equipe_vupt','entregadores','lojas','lojas_privado','membros','convites','grupos','produtos','variacoes','produtos_internos','enderecos','favoritos','cupons','faturas',
    'pedidos','pedido_codigos','corridas','devolucoes','reclamacoes','ocorrencias','vendas','lancamentos','vitrines','vitrine_vistas','denuncias','avisos','registro','arquivos','operacoes') loop
    execute format('alter table %I.%I enable row level security', case when r.t in ('convites','vitrine_vistas','operacoes') then 'privado' else 'public' end, r.t);
  end loop;
end $$;

/* ---------- vitrine pública ---------- */
create policy ler on public.config for select to anon, authenticated using (true);
create policy ler on public.lugares for select to anon, authenticated using (true);
create policy ler on public.categorias for select to anon, authenticated using (true);
create policy publico on public.lojas for select to anon using (status = 'ativa');
create policy ler on public.lojas for select to authenticated using (status = 'ativa' or id in (select privado.lojas_com('')) or (select privado.vupt(array['admin','atendimento','financeiro','coordenador'])));
create policy publico on public.produtos for select to anon using (ativo and apagado_em is null and privado.loja_no_ar(loja));
create policy ler on public.produtos for select to authenticated using ((ativo and apagado_em is null and privado.loja_no_ar(loja)) or loja in (select privado.lojas_com('')) or (select privado.vupt(array['admin','atendimento'])));
create policy publico on public.variacoes for select to anon using (apagado_em is null and produto in (select id from public.produtos));
create policy ler on public.variacoes for select to authenticated using ((apagado_em is null and produto in (select id from public.produtos)) or loja in (select privado.lojas_com('')));
create policy publico on public.grupos for select to anon using (apagado_em is null and privado.loja_no_ar(loja));
create policy ler on public.grupos for select to authenticated using ((apagado_em is null and privado.loja_no_ar(loja)) or loja in (select privado.lojas_com('')));
create policy publico on public.cupons for select to anon using (publico and ativo and ate > now() and privado.loja_no_ar(loja));
create policy ler on public.cupons for select to authenticated using ((publico and ativo and ate > now() and privado.loja_no_ar(loja)) or loja in (select privado.lojas_com('')));
create policy publico on public.vitrines for select to anon using (apagado_em is null and em > now() - interval '1 day' and privado.loja_no_ar(loja));
create policy ler on public.vitrines for select to authenticated using ((apagado_em is null and em > now() - interval '1 day' and privado.loja_no_ar(loja)) or loja in (select privado.lojas_com('')) or (select privado.vupt(array['admin','atendimento'])));
grant select on public.config, public.lugares, public.categorias, public.lojas, public.produtos, public.variacoes, public.grupos, public.cupons, public.vitrines to anon, authenticated;

/* ---------- cada pessoa com o que é seu ---------- */
create policy meu on public.perfis for select to authenticated using (id = (select auth.uid()));
create policy cria on public.perfis for insert to authenticated with check (id = (select auth.uid()));
create policy muda on public.perfis for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
grant select, insert (nome, fone), update (nome, fone) on public.perfis to authenticated;
create policy meu on public.enderecos for select to authenticated using (usuario = (select auth.uid()));
create policy cria on public.enderecos for insert to authenticated with check (usuario = (select auth.uid()));
create policy muda on public.enderecos for update to authenticated using (usuario = (select auth.uid())) with check (usuario = (select auth.uid()));
grant select, insert (id, nome, rua, ref, lugar, geo), update (nome, rua, ref, lugar, geo, apagado_em) on public.enderecos to authenticated;
create policy meu on public.favoritos for select to authenticated using (usuario = (select auth.uid()));
create policy cria on public.favoritos for insert to authenticated with check (usuario = (select auth.uid()));
create policy tira on public.favoritos for delete to authenticated using (usuario = (select auth.uid()));
grant select, insert (loja), delete on public.favoritos to authenticated;

/* ---------- a loja só enxerga a própria loja ---------- */
create policy muda on public.lojas for update to authenticated using (id in (select privado.lojas_com('loja'))) with check (id in (select privado.lojas_com('loja')));
-- bloqueio, fora do ar e castigo não estão na lista: a loja não consegue mudar
grant update (nome, cat, arte, c1, c2, logo, capa, endereco, fone, sobre, geo, horario, entrega_vupt, entrega_propria, retirada, entrega_preco, minimo, previsao, pagina, predio, montagem, aberta) on public.lojas to authenticated;
create policy ler on public.lojas_privado for select to authenticated using (loja in (select privado.lojas_com('financeiro')) or (select privado.vupt(array['admin','financeiro'])));
grant select on public.lojas_privado to authenticated;
create policy ler on public.membros for select to authenticated using (usuario = (select auth.uid()) or loja in (select privado.lojas_com('')) or (select privado.vupt(array['admin'])));
grant select on public.membros to authenticated;
create policy cria on public.grupos for insert to authenticated with check (loja in (select privado.lojas_com('produtos')));
create policy muda on public.grupos for update to authenticated using (loja in (select privado.lojas_com('produtos'))) with check (loja in (select privado.lojas_com('produtos')));
grant insert (id, loja, nome, min, max, opcoes), update (nome, min, max, opcoes, apagado_em) on public.grupos to authenticated;
create policy ler on public.produtos_internos for select to authenticated using (loja in (select privado.lojas_com('')));
grant select on public.produtos_internos to authenticated;
create policy cria on public.cupons for insert to authenticated with check (loja in (select privado.lojas_com('loja')));
create policy muda on public.cupons for update to authenticated using (loja in (select privado.lojas_com('loja'))) with check (loja in (select privado.lojas_com('loja')));
grant insert (id, loja, codigo, tipo, valor, minimo, ate, limite, ativo, publico), update (tipo, valor, minimo, ate, limite, ativo, publico) on public.cupons to authenticated;
create policy ler on public.lancamentos for select to authenticated using (loja in (select privado.lojas_com('financeiro')));
create policy cria on public.lancamentos for insert to authenticated with check (loja in (select privado.lojas_com('financeiro')));
create policy muda on public.lancamentos for update to authenticated using (loja in (select privado.lojas_com('financeiro'))) with check (loja in (select privado.lojas_com('financeiro')));
grant select, insert (id, loja, tipo, descricao, valor, em), update (tipo, descricao, valor, em, apagado_em) on public.lancamentos to authenticated;
create policy ler on public.vendas for select to authenticated using (loja in (select privado.lojas_com('financeiro')) or loja in (select privado.lojas_com('vender')));
grant select on public.vendas to authenticated;
create policy ler on public.faturas for select to authenticated using (loja in (select privado.lojas_com('financeiro')) or (select privado.vupt(array['admin','financeiro'])));
grant select on public.faturas to authenticated;

/* ---------- pedido: cliente, a loja dele, a coordenação e quem está levando ---------- */
create policy ler on public.pedidos for select to authenticated using (
  cliente = (select auth.uid()) or loja in (select privado.lojas_com('pedidos')) or loja in (select privado.lojas_com('financeiro')) or (select privado.vupt(array['admin','atendimento']))
  or (modo = 'vupt' and (select privado.vupt(array['coordenador']))) or id in (select privado.pedidos_que_levo()));
create policy so_cliente on public.pedido_codigos for select to authenticated using (cliente = (select auth.uid()));
create policy ler on public.corridas for select to authenticated using (
  loja in (select privado.lojas_com('pedidos')) or (select privado.vupt(array['admin','atendimento','coordenador'])) or entregador = (select privado.meu_entregador())
  or (st = 'pedida' and (select privado.entregador_livre()) and not ((select privado.meu_entregador()) = any(recusas))));
create policy ler on public.devolucoes for select to authenticated using (pedido in (select privado.meus_pedidos()) or loja in (select privado.lojas_com('pedidos')) or (select privado.vupt(array['admin','atendimento','financeiro'])) or (quem = 'Entregador' and (select privado.vupt(array['coordenador']))));
create policy ler on public.reclamacoes for select to authenticated using (pedido in (select privado.meus_pedidos()) or loja in (select privado.lojas_com('pedidos')) or (select privado.vupt(array['admin','atendimento'])));
create policy ler on public.ocorrencias for select to authenticated using (loja in (select privado.lojas_com('pedidos')) or (select privado.vupt(array['admin','atendimento','coordenador'])) or pedido in (select privado.pedidos_que_levo()));
grant select on public.pedidos, public.pedido_codigos, public.corridas, public.devolucoes, public.reclamacoes, public.ocorrencias to authenticated;

/* ---------- equipe da VUPT ---------- */
create policy ler on public.equipe_vupt for select to authenticated using (usuario = (select auth.uid()) or (select privado.vupt(array['admin'])));
create policy muda on public.equipe_vupt for update to authenticated using ((select privado.vupt(array['admin'])) and usuario <> (select auth.uid())) with check ((select privado.vupt(array['admin'])) and usuario <> (select auth.uid()));
grant select, update (papel, ativo) on public.equipe_vupt to authenticated;
create policy ler on public.entregadores for select to authenticated using (usuario = (select auth.uid()) or (select privado.vupt(array['admin','coordenador'])));
create policy cria on public.entregadores for insert to authenticated with check ((select privado.vupt(array['admin','coordenador'])));
create policy muda on public.entregadores for update to authenticated using ((select privado.vupt(array['admin','coordenador']))) with check ((select privado.vupt(array['admin','coordenador'])));
grant select, insert (id, nome, placa, fone, pix, situacao), update (nome, placa, fone, pix, situacao, ativo) on public.entregadores to authenticated;
create policy cria on public.lugares for insert to authenticated with check ((select privado.vupt(array['admin','coordenador'])));
create policy muda on public.lugares for update to authenticated using ((select privado.vupt(array['admin','coordenador']))) with check ((select privado.vupt(array['admin','coordenador'])));
grant insert, update (nome, preco, atende) on public.lugares to authenticated;
create policy cria on public.categorias for insert to authenticated with check ((select privado.vupt(array['admin'])));
create policy muda on public.categorias for update to authenticated using ((select privado.vupt(array['admin']))) with check ((select privado.vupt(array['admin'])));
grant insert, update on public.categorias to authenticated;
create policy muda on public.config for update to authenticated using ((select privado.vupt(array['admin']))) with check ((select privado.vupt(array['admin'])));
grant update (aceitar_min, pix_min, ignorados_dias, faixa) on public.config to authenticated; -- preço do plano só pela função que registra quem mudou
create policy ler on public.registro for select to authenticated using ((select privado.vupt(array['admin'])));
create policy ler on public.denuncias for select to authenticated using ((select privado.vupt(array['admin','atendimento'])));
create policy muda on public.denuncias for update to authenticated using ((select privado.vupt(array['admin','atendimento']))) with check ((select privado.vupt(array['admin','atendimento'])));
grant select on public.registro, public.denuncias to authenticated; grant update (resolvida) on public.denuncias to authenticated;

/* ---------- avisos e arquivos ---------- */
create policy ler on public.avisos for select to authenticated using (usuario = (select auth.uid()) or loja in (select privado.lojas_com('pedidos')) or (area = 'admin' and (select privado.vupt(array['admin','atendimento']))) or (area = 'entregas' and (select privado.vupt(array['coordenador']))));
create policy muda on public.avisos for update to authenticated using (usuario = (select auth.uid()) or loja in (select privado.lojas_com('pedidos')) or (area = 'admin' and (select privado.vupt(array['admin','atendimento']))) or (area = 'entregas' and (select privado.vupt(array['coordenador']))))
  with check (usuario = (select auth.uid()) or loja in (select privado.lojas_com('pedidos')) or (area = 'admin' and (select privado.vupt(array['admin','atendimento']))) or (area = 'entregas' and (select privado.vupt(array['coordenador']))));
grant select, update (lido) on public.avisos to authenticated;
create policy ler on public.arquivos for select to authenticated using (usuario = (select auth.uid()) or loja in (select privado.lojas_com('')) or (select privado.vupt(array['admin'])));
grant select on public.arquivos to authenticated;
