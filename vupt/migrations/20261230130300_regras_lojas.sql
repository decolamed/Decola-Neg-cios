-- Loja, equipe, produtos, balcão, vitrine e plano.
create function privado.mes(t timestamptz, soma int default 0) returns timestamptz language sql stable set search_path = '' as
$$ select (date_trunc('month', t at time zone 'America/Bahia') + make_interval(months => soma)) at time zone 'America/Bahia' $$;

/* ---------- abrir a loja ---------- */
create function public.criar_loja(p_op uuid, p_dados jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u text := privado.eu(); j jsonb; c public.config; s text := lower(trim(p_dados->>'id')); d text := regexp_replace(coalesce(p_dados->>'doc', ''), '\D', '', 'g'); f text; begin
  j := privado.ja_fez(p_op, 'criar_loja'); if j is not null then return j; end if; select * into c from public.config;
  perform privado.exige(s ~ '^[a-z0-9][a-z0-9-]{1,39}$', 'Use letras sem acento, números e traço no endereço da loja.'); perform privado.exige(not exists (select 1 from public.lojas where id = s), 'Este endereço já existe.');
  perform privado.exige((select count(*) from public.membros where usuario = u and papel = 'dono') < 5, 'Fale com a VUPT para abrir mais lojas.');
  f := concat_ws(', ', case when length(trim(coalesce(p_dados->>'nome', ''))) < 3 then 'Nome da loja' end, case when length(d) not in (11, 14) then 'CPF ou CNPJ' end, case when length(regexp_replace(coalesce(p_dados->>'fone', ''), '\D', '', 'g')) < 10 then 'WhatsApp' end,
    case when length(trim(coalesce(p_dados->>'endereco', ''))) < 4 then 'Endereço' end, case when coalesce(trim(p_dados->>'pix'), '') = '' or coalesce(trim(p_dados->>'titular'), '') = '' then 'Chave Pix' end,
    case when coalesce(p_dados->>'cobranca_forma', '') not in ('cartao','pixauto') then 'Cartão ou Pix Automático' end, case when (p_dados->>'aceite')::boolean is not true then 'Aceite das regras' end);
  if f <> '' then perform privado.recusa('Falta: ' || f || '.'); end if;
  insert into public.lojas(id, nome, cat, arte, c1, c2, endereco, fone, sobre, geo, horario, entrega_vupt, entrega_propria, retirada, entrega_preco, minimo, previsao, pagina, predio)
  values (s, trim(p_dados->>'nome'), p_dados->>'cat', coalesce(p_dados->>'arte', ''), coalesce(p_dados->>'c1', ''), coalesce(p_dados->>'c2', ''), trim(p_dados->>'endereco'), p_dados->>'fone', coalesce(p_dados->>'sobre', ''), p_dados->>'geo',
    coalesce(p_dados->'horario', (select jsonb_agg(jsonb_build_object('abre', '08:00', 'fecha', '18:00', 'on', g > 0)) from generate_series(0, 6) g)),
    coalesce((p_dados->>'entrega_vupt')::boolean, true), coalesce((p_dados->>'entrega_propria')::boolean, false), coalesce((p_dados->>'retirada')::boolean, true), coalesce((p_dados->>'entrega_preco')::int, 0), coalesce((p_dados->>'minimo')::int, 0), coalesce(p_dados->>'previsao', ''), coalesce(p_dados->'pagina', '{}'), coalesce(p_dados->'predio', '{}'));
  insert into public.lojas_privado(loja, doc, pix, titular, plano, cobranca_forma, gratis_ate, apurado)
  values (s, d, trim(p_dados->>'pix'), trim(p_dados->>'titular'), case when p_dados->>'plano' = 'porcentagem' then 'porcentagem' else 'fixo' end, p_dados->>'cobranca_forma', now() + make_interval(months => c.meses_gratis), privado.mes(now()));
  insert into public.membros(loja, usuario, papel, nome, fone) values (s, u, 'dono', privado.meu_nome(), p_dados->>'fone');
  insert into public.grupos(id, loja, nome, min, max, opcoes) select coalesce((g->>'id')::uuid, gen_random_uuid()), s, g->>'nome', (g->>'min')::int, (g->>'max')::int, g->'opcoes' from jsonb_array_elements(coalesce(p_dados->'grupos', '[]')) g;
  perform privado.registra('Sistema', 'Aprovou o cadastro automaticamente', trim(p_dados->>'nome')); perform privado.avisa(null, null, 'admin', trim(p_dados->>'nome') || ' entrou no VUPT', 'Cadastro completo, aprovado na hora.', '/a/loja/' || s);
  perform privado.avisa(null, s, null, 'Sua loja está aprovada', 'Cadastre os produtos e abra a loja.', '/g'); return privado.fez(p_op, jsonb_build_object('ok', true, 'loja', s));
end $$;

/* ---------- equipe: convite por link, vale uma vez e por 48 horas ---------- */
create function public.convidar(p_loja text, p_papel text, p_nome text default '', p_pode text[] default '{}', p_entregador uuid default null) returns text language plpgsql security definer set search_path = '' as $$
declare u text := privado.eu(); cod text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''); begin
  if p_loja is not null then
    perform privado.exige(p_loja in (select privado.lojas_com('equipe')), 'Você não pode mudar a equipe desta loja.'); perform privado.exige(p_papel in ('gerente','funcionario'), 'Função inválida.');
    perform privado.exige(p_papel <> 'gerente' or p_loja in (select privado.lojas_com('dono')), 'Só o dono convida gerente.');
    -- ninguém dá uma permissão que não tem
    perform privado.exige(not exists (select 1 from unnest(p_pode) o where p_loja not in (select privado.lojas_com(o))), 'Você não pode dar uma permissão que não tem.');
  elsif p_papel = 'entregador' then perform privado.exige(privado.vupt(array['admin','coordenador']) and exists (select 1 from public.entregadores where id = p_entregador and usuario is null), 'Escolha um entregador sem conta.');
  else perform privado.exige(privado.vupt(array['admin']) and p_papel in ('admin','atendimento','financeiro','coordenador'), 'Só a administração convida para a VUPT.'); end if;
  insert into privado.convites(resumo, loja, papel, pode, nome, entregador, por, vence) values (encode(sha256(cod::bytea), 'hex'), p_loja, p_papel, p_pode, left(p_nome, 80), p_entregador, u, now() + interval '48 hours'); return cod;
end $$;
create function public.aceitar_convite(p_codigo text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u text := privado.eu(); c privado.convites; nm text; begin
  select * into c from privado.convites where resumo = encode(sha256(p_codigo::bytea), 'hex') for update; perform privado.exige(c.resumo is not null and c.usado_em is null and c.vence > now(), 'Este convite não vale mais. Peça outro.');
  nm := coalesce((select nome from public.perfis where id = u), nullif(c.nome, ''), 'Sem nome');
  if c.loja is not null then insert into public.membros(loja, usuario, papel, nome, pode) values (c.loja, u, c.papel, nm, c.pode) on conflict (loja, usuario) do update set papel = excluded.papel, pode = excluded.pode, ativo = true where public.membros.papel <> 'dono'; perform privado.exige(found, 'O dono já faz parte da loja.');
  elsif c.papel = 'entregador' then perform privado.exige(not exists (select 1 from public.entregadores where usuario = u), 'Esta conta já é de um entregador.'); update public.entregadores set usuario = u where id = c.entregador and usuario is null; perform privado.exige(found, 'Este convite não vale mais. Peça outro.');
  else insert into public.equipe_vupt(usuario, papel) values (u, c.papel) on conflict (usuario) do update set papel = excluded.papel, ativo = true; end if;
  update privado.convites set usado_por = u, usado_em = now() where resumo = c.resumo; perform privado.registra(nm, 'Entrou na equipe como ' || c.papel, coalesce(c.loja, 'VUPT')); return jsonb_build_object('ok', true, 'loja', c.loja, 'papel', c.papel);
end $$;
create function public.mudar_membro(p_loja text, p_usuario text, p_pode text[], p_ativo boolean, p_papel text default null) returns void language plpgsql security definer set search_path = '' as $$
declare m public.membros; dono boolean := p_loja in (select privado.lojas_com('dono')); begin
  perform privado.exige(p_loja in (select privado.lojas_com('equipe')), 'Você não pode mudar a equipe desta loja.'); select * into m from public.membros where loja = p_loja and usuario = p_usuario for update;
  perform privado.exige(m.papel is not null and m.papel <> 'dono' and p_usuario <> auth.uid(), 'Esta pessoa não pode ser mudada por aqui.'); perform privado.exige(dono or (m.papel = 'funcionario' and coalesce(p_papel, 'funcionario') = 'funcionario'), 'Só o dono muda gerente.');
  perform privado.exige(coalesce(p_papel, m.papel) in ('gerente','funcionario'), 'Função inválida.'); perform privado.exige(not exists (select 1 from unnest(p_pode) o where p_loja not in (select privado.lojas_com(o))), 'Você não pode dar uma permissão que não tem.');
  update public.membros set pode = p_pode, ativo = p_ativo, papel = coalesce(p_papel, papel) where loja = p_loja and usuario = p_usuario; perform privado.registra(privado.meu_nome(), case when p_ativo then 'Mudou o acesso de ' else 'Tirou o acesso de ' end || m.nome, p_loja);
end $$;

/* ---------- produtos: funciona também na fila offline ---------- */
create function public.salvar_produto(p_op uuid, p_loja text, p_dados jsonb, p_versao int default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare j jsonb; p public.produtos; novo boolean; pid uuid := coalesce((p_dados->>'id')::uuid, gen_random_uuid()); r public.produtos; x jsonb; begin
  j := privado.ja_fez(p_op, 'salvar_produto'); if j is not null then return j; end if;
  perform privado.exige(p_loja in (select privado.lojas_com('produtos')), 'Você não pode mudar os produtos desta loja.');
  select * into p from public.produtos where id = pid for update; novo := p.id is null; perform privado.exige(novo or p.loja = p_loja, 'Produto não encontrado.');
  -- outra pessoa mudou antes: ninguém perde trabalho, o app mostra as duas versões
  if not novo and p_versao is not null and p_versao <> p.versao then return privado.fez(p_op, jsonb_build_object('ok', false, 'conflito', true, 'erro', 'Este produto foi mudado em outro aparelho.', 'atual', to_jsonb(p))); end if;
  for x in select * from jsonb_array_elements(coalesce(p_dados->'grupos', '[]')) loop perform privado.exige(exists (select 1 from public.grupos where id = (x->>'id')::uuid and loja = p_loja), 'Uma das opções não é desta loja.'); end loop;
  if novo then insert into public.produtos(id, loja, nome, descricao, preco, de, cat, arte, foto, tom, moto, ativo, estoque, grupos, campos)
    values (pid, p_loja, trim(p_dados->>'nome'), coalesce(p_dados->>'descricao', ''), (p_dados->>'preco')::int, (p_dados->>'de')::int, coalesce(p_dados->>'cat', ''), coalesce(p_dados->>'arte', ''), p_dados->>'foto', (p_dados->>'tom')::int, coalesce((p_dados->>'moto')::boolean, true), coalesce((p_dados->>'ativo')::boolean, true), (p_dados->>'estoque')::int, coalesce(p_dados->'grupos', '[]'), coalesce(p_dados->'campos', '{}')) returning * into r;
  else -- estoque não entra aqui: mudar o preço em um celular não pode desfazer a venda feita em outro
    r := jsonb_populate_record(p, p_dados - '{id,controla,loja,estoque,versao,atualizado_em,apagado_em}'::text[]);
    update public.produtos set nome = trim(r.nome), descricao = r.descricao, preco = r.preco, de = r.de, cat = r.cat, arte = r.arte, foto = r.foto, tom = r.tom, moto = r.moto, ativo = r.ativo, grupos = r.grupos, campos = r.campos, estoque = case when (p_dados->>'controla')::boolean is false then null else estoque end,
      apagado_em = case when (p_dados->>'apagado')::boolean then now() when p_dados ? 'apagado' then null else apagado_em end where id = pid returning * into r; end if;
  insert into public.produtos_internos(produto, loja, minimo, codigo) values (pid, p_loja, coalesce((p_dados->>'minimo')::int, 0), p_dados->>'codigo')
    on conflict (produto) do update set minimo = coalesce((p_dados->>'minimo')::int, public.produtos_internos.minimo), codigo = case when p_dados ? 'codigo' then excluded.codigo else public.produtos_internos.codigo end;
  if p_dados ? 'variacoes' then
    for x in select * from jsonb_array_elements(p_dados->'variacoes') loop
      perform privado.exige(not exists (select 1 from public.variacoes where id = (x->>'id')::uuid and produto <> pid), 'Variação inválida.');
      insert into public.variacoes(id, produto, loja, nome, estoque) values (coalesce((x->>'id')::uuid, gen_random_uuid()), pid, p_loja, x->>'nome', coalesce((x->>'estoque')::int, 0)) on conflict (id) do update set nome = excluded.nome, apagado_em = null; end loop;
    update public.variacoes set apagado_em = now() where produto = pid and apagado_em is null and nome not in (select v->>'nome' from jsonb_array_elements(p_dados->'variacoes') v); end if;
  return privado.fez(p_op, jsonb_build_object('ok', true, 'id', pid, 'versao', r.versao));
end $$;
-- Soma ou tira. Dois aparelhos sem internet podem mexer no mesmo produto e nada se perde.
create function public.mudar_estoque(p_op uuid, p_produto uuid, p_quanto int, p_variacao uuid default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare j jsonb; p public.produtos; e int; begin
  j := privado.ja_fez(p_op, 'mudar_estoque'); if j is not null then return j; end if; select * into p from public.produtos where id = p_produto for update;
  perform privado.exige(p.loja in (select privado.lojas_com('produtos')), 'Produto não encontrado.');
  if p_variacao is not null then update public.variacoes set estoque = estoque + p_quanto where id = p_variacao and produto = p.id returning estoque into e; else update public.produtos set estoque = coalesce(estoque, 0) + p_quanto where id = p.id returning estoque into e; end if;
  perform privado.exige(e is not null, 'Variação não encontrada.'); return privado.fez(p_op, jsonb_build_object('ok', true, 'estoque', e));
end $$;

/* ---------- balcão ---------- */
create function public.vender(p_op uuid, p_loja text, p_dados jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u text := privado.eu(); j jsonb; its jsonb; b int; d int := coalesce((p_dados->>'desconto')::int, 0); off boolean := coalesce((p_dados->>'offline')::boolean, false); q timestamptz := now(); conf text; v public.vendas; begin
  j := privado.ja_fez(p_op, 'vender'); if j is not null then return j; end if; perform privado.exige(p_loja in (select privado.lojas_com('vender')), 'Você não pode vender nesta loja.');
  if off then q := least(greatest((p_dados->>'em')::timestamptz, now() - interval '7 days'), now()); end if;
  -- a venda sem internet já aconteceu: entra com o preço cobrado, e o que não bater fica marcado para a loja conferir
  its := privado.monta_itens(p_loja, case when off then p_dados->'itens' else (select jsonb_agg(x - 'unit') from jsonb_array_elements(p_dados->'itens') x) end, off, false); b := privado.soma(its);
  perform privado.exige(d >= 0 and d <= b, 'Desconto maior que a venda.'); perform privado.exige(d = 0 or p_loja in (select privado.lojas_com('desconto')), 'Você não pode dar desconto.');
  if off then conf := nullif(concat_ws(' ', (select 'Estoque faltou: ' || string_agg(distinct pr.nome, ', ') || '.' from jsonb_array_elements(its) x join public.produtos pr on pr.id = (x->>'pid')::uuid left join public.variacoes va on va.id = (x->>'vid')::uuid where coalesce(va.estoque, pr.estoque) < (x->>'qtd')::int),
    (select 'Preço diferente do cadastro: ' || string_agg(distinct pr.nome, ', ') || '.' from jsonb_array_elements(its) x join public.produtos pr on pr.id = (x->>'pid')::uuid where jsonb_array_length(x->'adic') = 0 and (x->>'unit')::int <> pr.preco)), ''); end if;
  insert into public.vendas(id, loja, itens, bruto, desconto, total, pag, por, por_nome, cliente, em, offline, conferir) values (coalesce((p_dados->>'id')::uuid, gen_random_uuid()), p_loja, its, b, d, b - d, coalesce(p_dados->>'pag', 'Dinheiro'), u, (select nome from public.membros where loja = p_loja and usuario = u), left(p_dados->>'cliente', 80), q, off, conf) returning * into v;
  perform privado.mexe(its, -1); return privado.fez(p_op, jsonb_build_object('ok', true, 'id', v.id, 'num', v.num, 'total', v.total, 'conferir', conf));
end $$;
create function public.cancelar_venda(p_op uuid, p_venda uuid, p_motivo text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare j jsonb; v public.vendas; direto boolean; begin
  j := privado.ja_fez(p_op, 'cancelar_venda'); if j is not null then return j; end if; select * into v from public.vendas where id = p_venda for update; perform privado.exige(v.loja in (select privado.lojas_com('vender')), 'Venda não encontrada.');
  perform privado.exige(v.cancel_status is null or v.cancel_status = 'negado', 'Esta venda já tem um cancelamento.'); perform privado.exige(coalesce(trim(p_motivo), '') <> '', 'Diga o motivo.'); direto := v.loja in (select privado.lojas_com('cancelar'));
  update public.vendas set cancel_status = case when direto then 'aprovado' else 'pedido' end, cancel_motivo = left(p_motivo, 200), cancel_por = privado.meu_nome() where id = v.id;
  if direto then perform privado.mexe(v.itens, 1); else perform privado.avisa(null, v.loja, null, privado.meu_nome() || ' pediu para cancelar uma venda', '#' || v.num || ', ' || privado.rs(v.total), '/g/venda/' || v.id); end if; return privado.fez(p_op, jsonb_build_object('ok', true, 'direto', direto));
end $$;
create function public.decidir_venda(p_op uuid, p_venda uuid, p_sim boolean) returns jsonb language plpgsql security definer set search_path = '' as $$
declare j jsonb; v public.vendas; begin
  j := privado.ja_fez(p_op, 'decidir_venda'); if j is not null then return j; end if; select * into v from public.vendas where id = p_venda for update; perform privado.exige(v.loja in (select privado.lojas_com('cancelar')), 'Venda não encontrada.');
  perform privado.exige(v.cancel_status = 'pedido', 'Não há pedido de cancelamento.'); update public.vendas set cancel_status = case when p_sim then 'aprovado' else 'negado' end where id = v.id; if p_sim then perform privado.mexe(v.itens, 1); end if; return privado.fez(p_op, '{"ok":true}');
end $$;

/* ---------- vitrine e avaliações ---------- */
create function public.publicar_vitrine(p_op uuid, p_loja text, p_dados jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare j jsonb; i uuid; begin
  j := privado.ja_fez(p_op, 'publicar_vitrine'); if j is not null then return j; end if; perform privado.exige(p_loja in (select privado.lojas_com('loja')), 'Você não pode publicar por esta loja.');
  perform 1 from public.lojas where id = p_loja for update; -- uma por vez, para o limite do dia valer
  perform privado.exige(coalesce(p_dados->>'foto', p_dados->>'arte', nullif(p_dados->>'texto', '')) is not null, 'Coloque uma foto, um texto ou um produto.'); perform privado.exige(p_dados->>'produto' is null or exists (select 1 from public.produtos where id = (p_dados->>'produto')::uuid and loja = p_loja), 'Marque um produto da sua loja.');
  perform privado.exige((select count(*) from public.vitrines where loja = p_loja and apagado_em is null and em > now() - interval '1 day') < 10, 'São até 10 publicações por dia.');
  insert into public.vitrines(id, loja, foto, arte, fundo, texto, tx, produto) values (coalesce((p_dados->>'id')::uuid, gen_random_uuid()), p_loja, p_dados->>'foto', p_dados->>'arte', coalesce(p_dados->>'fundo', ''), left(coalesce(p_dados->>'texto', ''), 300), p_dados->'tx', (p_dados->>'produto')::uuid) returning id into i; return privado.fez(p_op, jsonb_build_object('ok', true, 'id', i));
end $$;
create function public.apagar_vitrine(p_id uuid) returns void language plpgsql security definer set search_path = '' as $$ begin update public.vitrines set apagado_em = now() where id = p_id and apagado_em is null and (loja in (select privado.lojas_com('loja')) or privado.vupt(array['admin','atendimento'])); perform privado.exige(found, 'Publicação não encontrada.'); end $$;
create function public.vi_vitrine(p_id uuid, p_tocou boolean default false) returns void language sql security definer set search_path = '' as
$$ insert into privado.vitrine_vistas select v.id, auth.uid(), p_tocou from public.vitrines v where v.id = p_id and auth.uid() is not null and v.em > now() - interval '1 day' on conflict (vitrine, usuario) do update set tocou = privado.vitrine_vistas.tocou or excluded.tocou $$;
create function public.numeros_vitrine(p_loja text) returns table (vitrine uuid, vistas bigint, toques bigint) language sql stable security definer set search_path = '' as
$$ select v.id, count(x.usuario), count(*) filter (where x.tocou) from public.vitrines v left join privado.vitrine_vistas x on x.vitrine = v.id where v.loja = p_loja and p_loja in (select privado.lojas_com('')) and v.em > now() - interval '7 days' group by v.id $$;
create function public.denunciar_vitrine(p_id uuid, p_motivo text) returns void language plpgsql security definer set search_path = '' as $$ begin perform privado.exige(coalesce(trim(p_motivo), '') <> '', 'Diga o motivo.'); insert into public.denuncias(vitrine, usuario, motivo) select id, privado.eu(), left(p_motivo, 300) from public.vitrines where id = p_id on conflict do nothing;
  if found then perform privado.avisa(null, null, 'admin', 'Publicação denunciada', left(p_motivo, 100), '/a/avisos'); end if; end $$;
-- Público: nota, comentário e só o primeiro nome.
create function public.avaliacoes(p_loja text) returns table (nota int, comentario text, resposta text, nome text, em timestamptz) language sql stable security definer set search_path = '' as
$$ select p.nota, p.comentario, p.resposta_loja, split_part(p.nome, ' ', 1), p.concluido_em from public.pedidos p where p.loja = p_loja and p.nota is not null order by p.concluido_em desc limit 100 $$;

/* ---------- conta da loja e administração ---------- */
create function public.mudar_pix(p_loja text, p_pix text, p_titular text) returns void language plpgsql security definer set search_path = '' as $$ begin
  perform privado.exige(p_loja in (select privado.lojas_com('dono')), 'Só o dono muda a chave Pix.'); perform privado.exige(trim(p_pix) <> '' and trim(p_titular) <> '', 'Informe a chave e o titular.'); update public.lojas_privado set pix = trim(p_pix), titular = trim(p_titular) where loja = p_loja;
  perform privado.registra(privado.meu_nome(), 'Mudou a chave Pix da loja', p_loja); perform privado.avisa(null, p_loja, null, 'A chave Pix da loja mudou', 'Se não foi você, fale com a VUPT agora.', '/g/conta'); end $$;
create function public.trocar_plano(p_loja text, p_plano text) returns void language plpgsql security definer set search_path = '' as $$ begin
  perform privado.exige(p_loja in (select privado.lojas_com('dono')), 'Só o dono muda o plano.'); perform privado.exige(p_plano in ('fixo','porcentagem'), 'Plano inválido.'); update public.lojas_privado set plano_novo = nullif(p_plano, plano) where loja = p_loja; perform privado.registra(privado.meu_nome(), 'Escolheu o plano ' || p_plano || ' para o próximo mês', p_loja); end $$;
create function public.apelar(p_loja text, p_texto text) returns void language plpgsql security definer set search_path = '' as $$ begin perform privado.exige(p_loja in (select privado.lojas_com('dono')), 'Só o dono pede a liberação.'); update public.lojas_privado set apelo = left(p_texto, 1000) where loja = p_loja and exists (select 1 from public.lojas where id = p_loja and bloqueada);
  perform privado.exige(found, 'A loja não está bloqueada.'); perform privado.avisa(null, null, 'admin', p_loja || ' pediu a liberação', left(p_texto, 100), '/a/loja/' || p_loja); end $$;
create function public.admin_loja(p_loja text, p_acao text, p_motivo text default '') returns void language plpgsql security definer set search_path = '' as $$
declare l public.lojas; begin
  perform privado.exige(privado.vupt(array['admin']), 'Só a administração faz isso.'); select * into l from public.lojas where id = p_loja for update; perform privado.exige(l.id is not null, 'Loja não encontrada.');
  case p_acao
  when 'bloquear' then perform privado.exige(not l.bloqueada, 'A loja já está bloqueada.'); perform privado.exige(coalesce(trim(p_motivo), '') <> '', 'Diga o motivo.'); update public.lojas set bloqueada = true where id = l.id; update public.lojas_privado set motivo_bloqueio = trim(p_motivo) where loja = l.id; perform privado.avisa(null, l.id, null, 'Loja bloqueada', trim(p_motivo), '/g');
  when 'autorizar' then perform privado.exige(l.bloqueada, 'A loja não está bloqueada.'); update public.lojas set bloqueada = false, fechada_ate = null where id = l.id; update public.lojas_privado set motivo_bloqueio = null, ignorados = '{}', apelo = null where loja = l.id; perform privado.avisa(null, l.id, null, 'Loja liberada', 'Você já pode receber pedidos.', '/g');
  when 'pausar' then update public.lojas set status = 'pausada' where id = l.id; update public.lojas_privado set pausa_por = 'admin' where loja = l.id;
  when 'voltar' then update public.lojas set status = 'ativa' where id = l.id; update public.lojas_privado set pausa_por = null where loja = l.id;
  else perform privado.recusa('Ação inválida.'); end case; perform privado.registra(privado.meu_nome(), initcap(p_acao) || coalesce(': ' || nullif(trim(p_motivo), ''), ''), l.nome);
end $$;

/* ---------- plano: a única cobrança do VUPT. Fica desligada até os valores serem aprovados ---------- */
create function public.ligar_cobranca(p_mensalidade int, p_pct numeric, p_ligada boolean) returns void language plpgsql security definer set search_path = '' as $$ begin
  perform privado.exige(privado.vupt(array['admin']), 'Só a administração faz isso.'); perform privado.exige(p_mensalidade >= 0 and p_pct between 0 and 100, 'Valor inválido.');
  -- ligar não cobra o passado: a conta começa no mês atual
  if p_ligada and not (select cobranca_ligada from public.config) then update public.lojas_privado set apurado = greatest(apurado, privado.mes(now())); end if;
  update public.config set mensalidade = p_mensalidade, pct = p_pct, cobranca_ligada = p_ligada where id; perform privado.registra(privado.meu_nome(), case when p_ligada then 'Ligou' else 'Desligou' end || ' a cobrança do plano: ' || privado.rs(p_mensalidade) || ' ou ' || p_pct || '%', 'Planos'); end $$;
create function privado.fecha_mes(l text) returns void language plpgsql set search_path = '' as $$
declare k public.lojas_privado; c public.config; fim timestamptz; b int; n int; cheio int; gr boolean; cr int; vl int; f uuid := gen_random_uuid(); begin
  select * into k from public.lojas_privado where loja = l for update; select * into c from public.config; fim := privado.mes(k.apurado, 1); if fim > now() then return; end if;
  select count(*), coalesce(sum(greatest(0, p.produtos - p.desconto - coalesce(d.valor, 0))), 0) into n, b from public.pedidos p left join public.devolucoes d on d.pedido = p.id and d.quem = 'Loja' where p.loja = l and p.status = 'concluido' and p.fatura is null and p.concluido_em < fim and p.concluido_em >= k.apurado;
  cheio := case when k.plano = 'fixo' then c.mensalidade else round(b * c.pct / 100)::int end; gr := k.plano = 'fixo' and k.gratis_ate > k.apurado; cr := case when k.plano = 'porcentagem' then least(k.credito, cheio) else 0 end; vl := case when gr then 0 else cheio - cr end;
  insert into public.faturas(id, loja, plano, de, ate, base, pct, credito, valor, pedidos, vence, status) values (f, l, k.plano, k.apurado, fim, b, case when k.plano = 'porcentagem' then c.pct else 0 end, cr, vl, n, fim + make_interval(days => c.vence_dia - 1, hours => 9), case when vl > 0 then 'aberta' else 'isenta' end);
  update public.pedidos set fatura = f where loja = l and status = 'concluido' and fatura is null and concluido_em < fim and concluido_em >= k.apurado;
  update public.lojas_privado set credito = credito - cr, apurado = fim, plano = coalesce(plano_novo, plano), plano_novo = null where loja = l;
  perform privado.avisa(null, l, null, case when vl > 0 then 'Fatura de ' || privado.rs(vl) else 'Nada a pagar este mês' end, case when vl > 0 then 'Vence no dia ' || c.vence_dia || '.' else 'O mês fechou sem cobrança.' end, '/g/fatura/' || f);
end $$;
-- A loja nunca marca a própria fatura como paga: hoje só o financeiro; depois, o aviso do Asaas.
create function public.quitar_fatura(p_fatura uuid, p_como text) returns void language plpgsql security definer set search_path = '' as $$
declare f public.faturas; begin
  perform privado.exige(privado.vupt(array['admin','financeiro']), 'Só o financeiro da VUPT faz isso.'); select * into f from public.faturas where id = p_fatura for update; perform privado.exige(f.status in ('aberta','recusada'), 'Esta fatura já foi resolvida.');
  update public.faturas set status = 'paga', paga_em = now(), como = left(p_como, 40) where id = f.id;
  if not exists (select 1 from public.faturas where loja = f.loja and status in ('aberta','recusada') and vence <= now()) and exists (select 1 from public.lojas_privado where loja = f.loja and pausa_por = 'fatura') then update public.lojas set status = 'ativa' where id = f.loja; update public.lojas_privado set pausa_por = null where loja = f.loja; end if;
  perform privado.registra(privado.meu_nome(), 'Confirmou pagamento de ' || privado.rs(f.valor), f.loja); perform privado.avisa(null, f.loja, null, 'Plano pago', privado.rs(f.valor) || ' por ' || left(p_como, 40) || '.', '/g/fatura/' || f.id); end $$;

/* ---------- relógio: o Amplify não tem tarefa agendada, então quem está com o app aberto dá corda ---------- */
create function public.relogio() returns int language plpgsql security definer set search_path = '' as $$
declare r record; n int := 0; c public.config; begin
  perform privado.eu(); if not pg_try_advisory_xact_lock(7301) then return 0; end if; select * into c from public.config;
  for r in select p.id, p.num, p.loja from public.pedidos p where p.status = 'aguardando_loja' and p.nao_achou is null and not p.lembrou and p.prazo > now() and p.prazo < now() + interval '5 minutes' loop
    update public.pedidos set lembrou = true where id = r.id; perform privado.avisa(null, r.loja, null, 'Faltam 5 minutos para responder o #' || r.num, 'Sem resposta, a loja fecha até amanhã.', '/g/pedido/' || r.id); n := n + 1; end loop;
  for r in select id from public.pedidos where status in ('aguardando_pix','aguardando_loja') and prazo <= now() order by prazo limit 100 loop if privado.vence(r.id) then n := n + 1; end if; end loop;
  for r in select id, num, loja, cliente, modo from public.pedidos where status = 'caminho' and not cobrou and (t->>'caminho')::timestamptz < now() - interval '2 hours' limit 100 loop
    update public.pedidos set cobrou = true where id = r.id; perform privado.avisa(r.cliente, null, null, 'Seu pedido chegou?', 'Abra o pedido e avise que recebeu.', '/pedido/' || r.id); n := n + 1;
    if r.modo = 'vupt' then perform privado.avisa(null, null, 'entregas', 'O #' || r.num || ' já foi entregue?', 'Saiu há mais de 2 horas e ninguém confirmou.', '/e/corrida/' || r.id); else perform privado.avisa(null, r.loja, null, 'O #' || r.num || ' já foi entregue?', 'Saiu há mais de 2 horas e ninguém confirmou.', '/g/pedido/' || r.id); end if; end loop;
  update public.lojas set fechada_ate = null where fechada_ate <= now();
  if c.cobranca_ligada then
    for r in select loja from public.lojas_privado where privado.mes(apurado, 1) <= now() limit 200 loop perform privado.fecha_mes(r.loja); n := n + 1; end loop;
    for r in update public.faturas set status = 'recusada' where status = 'aberta' and vence <= now() returning id, loja, valor loop perform privado.avisa(null, r.loja, null, 'O plano venceu', 'Regularize ' || privado.rs(r.valor) || ' em até ' || c.tolerancia || ' dias.', '/g/plano'); n := n + 1; end loop;
    for r in update public.lojas l set status = 'pausada' where l.status = 'ativa' and exists (select 1 from public.faturas f where f.loja = l.id and f.status = 'recusada' and f.vence + make_interval(days => c.tolerancia) <= now()) returning l.id loop update public.lojas_privado set pausa_por = 'fatura' where loja = r.id; perform privado.avisa(null, r.id, null, 'Loja fora do ar', 'O plano está atrasado.', '/g'); n := n + 1; end loop;
  end if; return n;
end $$;

revoke execute on function public.criar_loja, public.convidar, public.aceitar_convite, public.mudar_membro, public.salvar_produto, public.mudar_estoque, public.vender, public.cancelar_venda, public.decidir_venda, public.publicar_vitrine, public.apagar_vitrine, public.vi_vitrine, public.numeros_vitrine, public.denunciar_vitrine, public.avaliacoes,
  public.mudar_pix, public.trocar_plano, public.apelar, public.admin_loja, public.ligar_cobranca, public.quitar_fatura, public.relogio from public, anon;
grant execute on function public.criar_loja, public.convidar, public.aceitar_convite, public.mudar_membro, public.salvar_produto, public.mudar_estoque, public.vender, public.cancelar_venda, public.decidir_venda, public.publicar_vitrine, public.apagar_vitrine, public.vi_vitrine, public.numeros_vitrine, public.denunciar_vitrine, public.avaliacoes,
  public.mudar_pix, public.trocar_plano, public.apelar, public.admin_loja, public.ligar_cobranca, public.quitar_fatura, public.relogio to authenticated;
grant execute on function public.avaliacoes to anon;
