-- As mesmas regras de src/nucleo.ts, agora no servidor. O app manda só a intenção: preço, frete, desconto e prazo são calculados aqui.
create function privado.recusa(msg text) returns void language plpgsql set search_path = '' as $$ begin raise exception using errcode = 'P0001', message = msg; end $$;
create function privado.exige(ok boolean, msg text) returns void language plpgsql set search_path = '' as $$ begin if ok is not true then raise exception using errcode = 'P0001', message = msg; end if; end $$;
create function privado.rs(c bigint) returns text language sql immutable set search_path = '' as $$ select 'R$ ' || replace(to_char(c / 100.0, 'FM999999990.00'), '.', ',') $$;
create function privado.eu() returns text language plpgsql stable set search_path = '' as $$ begin if auth.uid() is null then raise exception using errcode = 'P0001', message = 'Entre na sua conta.'; end if; return auth.uid(); end $$;
create function privado.meu_nome() returns text language sql stable set search_path = '' as $$ select coalesce((select nome from public.perfis where id = auth.uid()), 'Sem nome') $$;
create function privado.avisa(u text, l text, a text, tt text, tx text, lk text) returns void language sql set search_path = '' as
$$ insert into public.avisos(usuario, loja, area, titulo, texto, link) select u, l, a, tt, tx, lk where num_nonnulls(u, l, a) = 1 $$;
create function privado.registra(q text, o text, onde text) returns void language sql set search_path = '' as $$ insert into public.registro(usuario, quem, oque, onde) values (auth.uid(), q, o, onde) $$;

-- Mesma ação enviada duas vezes: devolve a primeira resposta, sem repetir o efeito.
create function privado.ja_fez(p_op uuid, p_nome text) returns jsonb language plpgsql set search_path = '' as $$
declare r privado.operacoes; begin
  perform privado.exige(p_op is not null, 'Falta o número da operação.');
  insert into privado.operacoes(id, usuario, nome) values (p_op, privado.eu(), p_nome) on conflict (id) do nothing;
  if found then return null; end if;
  select * into r from privado.operacoes where id = p_op;
  perform privado.exige(r.usuario = auth.uid() and r.nome = p_nome, 'Número de operação já usado.');
  return coalesce(r.resultado, '{"ok":true}'::jsonb) || '{"repetida":true}'::jsonb;
end $$;
create function privado.fez(p_op uuid, r jsonb) returns jsonb language plpgsql set search_path = '' as $$ begin update privado.operacoes set resultado = r where id = p_op; return r; end $$;

create function privado.loja_aberta(l public.lojas, t timestamptz) returns boolean language plpgsql stable set search_path = '' as $$
declare h jsonb; m time := (t at time zone 'America/Bahia')::time; a time; f time; begin
  if l.status <> 'ativa' or l.bloqueada or l.fechada_ate > t or not l.aberta then return false; end if;
  h := l.horario -> extract(dow from t at time zone 'America/Bahia')::int; if not coalesce((h->>'on')::boolean, false) then return false; end if;
  a := (h->>'abre')::time; f := (h->>'fecha')::time; return case when f > a then m >= a and m < f else m >= a or m < f end;
end $$;

-- Confere as opções escolhidas e devolve o preço de uma unidade, na tabela da loja.
create function privado.unitario(p public.produtos, adic text[]) returns int language plpgsql stable set search_path = '' as $$
declare total int := p.preco; g record; o jsonb; n int; disp int; mx int; mn int; achadas int := 0; begin
  if cardinality(adic) <> (select count(distinct x) from unnest(adic) x) then perform privado.recusa(p.nome || ': opção repetida.'); end if;
  for g in select gr.*, (r->>'max')::int as teto from jsonb_array_elements(p.grupos) r join public.grupos gr on gr.id = (r->>'id')::uuid and gr.loja = p.loja and gr.apagado_em is null loop
    select count(*) into disp from jsonb_array_elements(g.opcoes) x where (x->>'ativo')::boolean; continue when disp = 0;
    mx := least(coalesce(g.teto, g.max), disp); mn := least(g.min, mx); n := 0;
    for o in select x from jsonb_array_elements(g.opcoes) x where (x->>'ativo')::boolean and (g.nome || ': ' || (x->>'nome')) = any(adic) loop n := n + 1; total := total + (o->>'preco')::int; end loop;
    if n < mn then perform privado.recusa(p.nome || ': escolha ' || mn || ' em ' || g.nome || '.'); end if; if n > mx then perform privado.recusa(p.nome || ': são até ' || mx || ' em ' || g.nome || '.'); end if;
    achadas := achadas + n;
  end loop;
  if achadas <> cardinality(adic) then perform privado.recusa(p.nome || ': uma das opções não está disponível agora.'); end if;
  return total;
end $$;

-- Monta os itens com nome e preço do banco e confere o estoque. Trava os produtos para dois clientes não levarem o último.
create function privado.monta_itens(l text, pedidos jsonb, livre boolean, so_moto boolean) returns jsonb language plpgsql set search_path = '' as $$
declare i jsonb; p public.produtos; v public.variacoes; r jsonb := '[]'; q int; adic text[]; tem int; pede int; begin
  if jsonb_typeof(pedidos) is distinct from 'array' or jsonb_array_length(pedidos) not between 1 and 60 then perform privado.recusa('Seu carrinho está vazio.'); end if;
  perform 1 from public.produtos where loja = l and id in (select (x->>'pid')::uuid from jsonb_array_elements(pedidos) x) order by id for update;
  for i in select x from jsonb_array_elements(pedidos) x loop
    select * into p from public.produtos where id = (i->>'pid')::uuid and loja = l; perform privado.exige(found, 'Cada pedido é de uma loja só.');
    q := (i->>'qtd')::int; perform privado.exige(q between 1 and 999, 'Quantidade inválida.');
    if not livre and (not p.ativo or p.apagado_em is not null) then perform privado.recusa(p.nome || ' não está disponível.'); end if;
    if so_moto then perform privado.exige(p.moto, 'Um dos produtos não cabe na moto. Escolha outra forma de receber.'); end if;
    v := null;
    if exists (select 1 from public.variacoes where produto = p.id and apagado_em is null) then
      select * into v from public.variacoes where id = (i->>'vid')::uuid and produto = p.id and (livre or apagado_em is null);
      if v.id is null then perform privado.recusa('Escolha a opção de ' || p.nome || '.'); end if;
    end if;
    tem := case when v.id is not null then v.estoque else p.estoque end;
    select sum((x->>'qtd')::int) into pede from jsonb_array_elements(pedidos) x where (x->>'pid')::uuid = p.id and (v.id is null or (x->>'vid')::uuid = v.id);
    if not livre and tem is not null and pede > tem then perform privado.recusa('Só restam ' || greatest(tem, 0) || ' de ' || p.nome || '.'); end if;
    adic := array(select jsonb_array_elements_text(coalesce(i->'adic', '[]')));
    r := r || jsonb_build_object('pid', p.id, 'nome', p.nome, 'arte', p.arte, 'foto', p.foto, 'tom', p.tom, 'qtd', q, 'adic', to_jsonb(adic), 'obs', left(i->>'obs', 300), 'vid', v.id, 'vnome', v.nome,
      'unit', case when livre and i ? 'unit' then greatest((i->>'unit')::int, 0) else privado.unitario(p, adic) end);
  end loop;
  return r;
end $$;
create function privado.soma(itens jsonb) returns int language sql immutable set search_path = '' as $$ select sum((x->>'unit')::int * (x->>'qtd')::int)::int from jsonb_array_elements(itens) x $$;
create function privado.mexe(itens jsonb, sinal int) returns void language plpgsql set search_path = '' as $$
declare r record; begin
  for r in select (x->>'pid')::uuid pid, (x->>'vid')::uuid vid, sum((x->>'qtd')::int) q from jsonb_array_elements(itens) x group by 1, 2 order by 1, 2 loop
    if r.vid is not null then update public.variacoes set estoque = estoque + sinal * r.q where id = r.vid;
      update public.produtos set atualizado_em = now() where id = r.pid;
    else update public.produtos set estoque = estoque + sinal * r.q where id = r.pid and estoque is not null; end if;
  end loop;
end $$;

create function privado.vai(p_id uuid, st text, em timestamptz) returns void language sql set search_path = '' as
$$ update public.pedidos set status = st, t = t || jsonb_build_object(st, em), concluido_em = case when st = 'concluido' then em else concluido_em end where id = p_id $$;
create function privado.encerra(p public.pedidos, st text, por text, em timestamptz, pago boolean) returns void language plpgsql set search_path = '' as $$ begin
  perform privado.vai(p.id, st, em); update public.pedidos set motivo = por where id = p.id; perform privado.mexe(p.itens, 1);
  if p.cupom is not null and p.t ? 'aguardando_loja' then update public.cupons set usos = greatest(usos - 1, 0) where loja = p.loja and codigo = p.cupom; end if;
  if pago then insert into public.devolucoes(pedido, loja, valor, motivo, quem) values (p.id, p.loja, p.total, por, 'Loja') on conflict do nothing;
    perform privado.avisa(null, p.loja, null, 'Devolva ' || privado.rs(p.total), 'Pedido #' || p.num || '. Faça a devolução no app do seu banco.', '/g/pedido/' || p.id); end if;
end $$;

-- Vence o que passou do prazo. Usa a hora do prazo, então dá o mesmo resultado mesmo se rodar mais tarde.
create function privado.vence(p_id uuid) returns boolean language plpgsql set search_path = '' as $$
declare p public.pedidos; c public.config; ig timestamptz[]; nl text; begin
  select * into p from public.pedidos where id = p_id for update; if p.prazo > now() or p.status not in ('aguardando_pix','aguardando_loja') then return false; end if;
  select * into c from public.config; select nome into nl from public.lojas where id = p.loja for update;
  if p.status = 'aguardando_pix' then perform privado.encerra(p, 'pix_vencido', 'O tempo para pagar acabou', p.prazo, false); return true; end if;
  if p.nao_achou is not null then perform privado.encerra(p, 'cancelado', 'A loja não achou o Pix', p.prazo, false);
    perform privado.avisa(p.cliente, null, null, 'Pedido #' || p.num || ' cancelado', 'A loja não achou o Pix.', '/pedido/' || p.id); return true; end if;
  perform privado.encerra(p, 'ignorado', 'A loja não respondeu a tempo', p.prazo, true);
  update public.lojas_privado set ignorados = array(select x from unnest(ignorados) x where x > p.prazo - make_interval(days => c.ignorados_dias)) || p.prazo where loja = p.loja returning ignorados into ig;
  perform privado.avisa(p.cliente, null, null, 'A loja não respondeu', nl || ' deve devolver ' || privado.rs(p.total) || ' para você.', '/pedido/' || p.id);
  if cardinality(ig) >= 2 then
    update public.lojas set bloqueada = true where id = p.loja; update public.lojas_privado set motivo_bloqueio = '2 pedidos sem resposta' where loja = p.loja; perform privado.registra('Sistema', 'Bloqueou a loja por 2 pedidos ignorados', nl);
    perform privado.avisa(null, p.loja, null, 'Loja bloqueada', 'Foram 2 pedidos sem resposta. Peça a autorização da VUPT.', '/g'); perform privado.avisa(null, null, 'admin', nl || ' foi bloqueada', '2 pedidos ignorados.', '/a/loja/' || p.loja);
  else update public.lojas set fechada_ate = (date_trunc('day', p.prazo at time zone 'America/Bahia') + interval '1 day') at time zone 'America/Bahia' where id = p.loja;
    perform privado.registra('Sistema', 'Fechou a loja até amanhã', nl); perform privado.avisa(null, p.loja, null, 'Sua loja fechou por hoje', 'O pedido #' || p.num || ' ficou sem resposta.', '/g'); end if;
  return true;
end $$;

create function public.criar_pedido(p_op uuid, p_dados jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u text := privado.eu(); j jsonb; l public.lojas; pr public.lojas_privado; c public.config; cp public.cupons; itens jsonb; prod int; f int := 0; des int := 0; m text := p_dados->>'modo'; g public.lugares; novo public.pedidos; begin
  j := privado.ja_fez(p_op, 'criar_pedido'); if j is not null then return j; end if;
  select * into c from public.config; select * into l from public.lojas where id = p_dados->>'loja'; perform privado.exige(found, 'Loja não encontrada.'); select * into pr from public.lojas_privado where loja = l.id;
  perform privado.exige(privado.loja_aberta(l, now()), 'A loja está fechada agora.'); perform privado.exige(coalesce(pr.pix, '') <> '', 'Esta loja ainda não cadastrou a chave Pix.');
  perform privado.exige(coalesce(trim(p_dados->>'nome'), '') <> '' and coalesce(trim(p_dados->>'fone'), '') <> '', 'Informe nome e celular.');
  perform privado.exige(m in ('vupt','propria','retirada'), 'Escolha como receber.');
  itens := privado.monta_itens(l.id, p_dados->'itens', false, m = 'vupt'); prod := privado.soma(itens);
  if prod < l.minimo then perform privado.recusa('O pedido mínimo desta loja é ' || privado.rs(l.minimo) || '.'); end if;
  if m = 'retirada' then perform privado.exige(l.retirada, 'Esta loja não faz retirada.');
  else perform privado.exige(coalesce(trim(p_dados->>'endereco'), '') <> '', 'Escolha o endereço.');
    if m = 'propria' then perform privado.exige(l.entrega_propria, 'Esta loja não faz entrega própria.'); f := l.entrega_preco;
    else perform privado.exige(l.entrega_vupt, 'Esta loja não usa a Entrega VUPT.'); select * into g from public.lugares where id = p_dados->>'lugar'; perform privado.exige(coalesce(g.atende, false), 'A Entrega VUPT ainda não chega neste endereço.'); f := g.preco; end if;
  end if;
  if coalesce(trim(p_dados->>'cupom'), '') <> '' then
    select * into cp from public.cupons where loja = l.id and codigo = upper(trim(p_dados->>'cupom')); perform privado.exige(coalesce(cp.ativo, false), 'Este cupom não vale nesta loja.'); perform privado.exige(cp.ate > now(), 'Este cupom já venceu.');
    perform privado.exige(cp.usos < cp.limite, 'Este cupom acabou.'); if prod < cp.minimo then perform privado.recusa('Cupom para compras a partir de ' || privado.rs(cp.minimo) || '.'); end if;
    des := least(prod, case when cp.tipo = 'valor' then cp.valor else round(prod * cp.valor / 100.0)::int end);
  end if;
  insert into public.pedidos(id, loja, cliente, nome, fone, itens, produtos, desconto, cupom, frete, total, modo, endereco, ref, lugar, geo, pix_chave, pix_titular, t, prazo, pelo_link)
  values (coalesce((p_dados->>'id')::uuid, gen_random_uuid()), l.id, u, left(trim(p_dados->>'nome'), 80), left(trim(p_dados->>'fone'), 20), itens, prod, des, case when des > 0 then cp.codigo end, f, prod - des + f, m,
    case when m <> 'retirada' then left(p_dados->>'endereco', 200) end, case when m <> 'retirada' then left(p_dados->>'ref', 200) end, case when m <> 'retirada' then p_dados->>'lugar' end, case when m <> 'retirada' and p_dados->>'geo' ~ '^-?[0-9.]+,-?[0-9.]+$' then p_dados->>'geo' end,
    pr.pix, pr.titular, jsonb_build_object('aguardando_pix', now()), now() + make_interval(mins => c.pix_min), coalesce((p_dados->>'pelo_link')::boolean, false)) returning * into novo;
  if m = 'retirada' then insert into public.pedido_codigos values (novo.id, u, lpad((('x' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 7))::bit(28)::int % 9000 + 1000)::text, 4, '0')); end if;
  perform privado.mexe(itens, -1); perform privado.avisa(null, l.id, null, 'Pedido #' || novo.num || ' chegou', 'O cliente está fazendo o Pix de ' || privado.rs(novo.total) || '.', '/g/pedido/' || novo.id);
  return privado.fez(p_op, jsonb_build_object('ok', true, 'pedido', to_jsonb(novo)));
end $$;

-- Todas as passagens do pedido, com quem pode fazer cada uma.
create function public.pedido_acao(p_op uuid, p_pedido uuid, p_acao text, p_dados jsonb default '{}') returns jsonb language plpgsql security definer set search_path = '' as $$
declare u text := privado.eu(); j jsonb; p public.pedidos; k public.corridas; d public.devolucoes; rc public.reclamacoes; e public.entregadores; c public.config; nl text; lk text; lg text;
  cli boolean; loj boolean; adm boolean; coo boolean; ent uuid := privado.meu_entregador(); meu boolean; v int; x text; ft public.faturas; begin
  j := privado.ja_fez(p_op, 'pedido:' || p_acao); if j is not null then return j; end if;
  select * into p from public.pedidos where id = p_pedido for update;
  cli := p.cliente = u; loj := p.loja in (select privado.lojas_com('pedidos')); adm := privado.vupt(array['admin','atendimento']); coo := p.modo = 'vupt' and privado.vupt(array['admin','coordenador']);
  select * into k from public.corridas where pedido = p.id; meu := ent is not null and k.entregador = ent;
  -- quem não tem relação com o pedido recebe a mesma resposta de um pedido que não existe
  if p.id is null or not (coalesce(cli, false) or loj or adm or coo or meu or (ent is not null and k.st = 'pedida')) then perform privado.recusa('Pedido não encontrado.'); end if;
  if privado.vence(p.id) then select * into p from public.pedidos where id = p.id; return privado.fez(p_op, jsonb_build_object('ok', false, 'erro', 'O tempo para responder acabou.', 'status', p.status)); end if;
  select * into c from public.config; select nome into nl from public.lojas where id = p.loja; lk := '/pedido/' || p.id; lg := '/g/pedido/' || p.id;

  case
  /* cliente */
  when p_acao = 'informar_pix' and cli then
    perform privado.exige(p.status = 'aguardando_pix', 'O prazo deste Pix acabou.'); perform privado.vai(p.id, 'aguardando_loja', now()); update public.pedidos set prazo = now() + make_interval(mins => c.aceitar_min) where id = p.id;
    if p.cupom is not null then update public.cupons set usos = usos + 1 where loja = p.loja and codigo = p.cupom; end if;
    perform privado.avisa(null, p.loja, null, 'Confira o Pix do #' || p.num, 'O cliente avisou que pagou ' || privado.rs(p.total) || '. Responda em ' || c.aceitar_min || ' minutos.', lg);
  when p_acao = 'insistir_pix' and cli then
    perform privado.exige(p.status = 'aguardando_loja' and p.nao_achou is not null, 'O prazo acabou.'); update public.pedidos set nao_achou = null, insistiu = true, prazo = now() + make_interval(mins => c.aceitar_min) where id = p.id;
    perform privado.avisa(null, p.loja, null, 'Confira de novo o Pix do #' || p.num, 'O cliente conferiu e diz que pagou.', lg);
  when p_acao = 'cancelar' and cli then
    perform privado.exige(p.status in ('aguardando_pix','aguardando_loja'), 'A loja já aceitou. Fale com ela ou abra uma reclamação.');
    perform privado.encerra(p, 'cancelado', coalesce(nullif(left(p_dados->>'motivo', 200), ''), 'O cliente desistiu'), now(), p.status = 'aguardando_loja' and p.nao_achou is null);
    if p.status = 'aguardando_loja' then perform privado.avisa(null, p.loja, null, 'Pedido #' || p.num || ' cancelado', 'O cliente desistiu antes de você aceitar.', lg); end if;
  when p_acao = 'cobrar_devolucao' and cli then
    perform privado.exige(p.status in ('pix_vencido','cancelado') and not exists (select 1 from public.devolucoes where pedido = p.id), 'Este pedido já tem uma devolução.');
    insert into public.devolucoes(pedido, loja, valor, motivo, quem) values (p.id, p.loja, p.total, 'O cliente diz que pagou', 'Loja');
    perform privado.avisa(null, p.loja, null, 'Cliente diz que pagou o #' || p.num, 'Se o Pix caiu, devolva ' || privado.rs(p.total) || '.', lg); perform privado.avisa(null, null, 'admin', 'Devolução em aberto no #' || p.num, 'O cliente diz que pagou.', '/a/devolucoes');
  when p_acao = 'recebi' and cli then
    perform privado.exige(p.status = 'caminho', 'Este pedido ainda não saiu para entrega.'); perform privado.vai(p.id, 'concluido', now()); perform privado.avisa(null, p.loja, null, 'O cliente recebeu o #' || p.num, 'Pedido concluído.', lg);
    if p.modo = 'vupt' then perform privado.avisa(null, null, 'entregas', 'O cliente recebeu o #' || p.num, 'Corrida concluída.', '/e/corrida/' || p.id); end if;
  when p_acao = 'reclamar' and cli then
    v := (p_dados->>'valor')::int; perform privado.exige(p.status in ('caminho','concluido','preparo','pronto'), 'Este pedido não aceita reclamação.'); perform privado.exige(v > 0 and v <= p.total, 'Valor inválido.');
    perform privado.exige(coalesce(trim(p_dados->>'motivo'), '') <> '', 'Diga o motivo.'); perform privado.exige(not exists (select 1 from public.reclamacoes where pedido = p.id), 'Já existe uma reclamação neste pedido.');
    insert into public.reclamacoes(pedido, loja, motivo, texto, valor) values (p.id, p.loja, left(p_dados->>'motivo', 100), left(coalesce(p_dados->>'texto', ''), 1000), v);
    perform privado.avisa(null, p.loja, null, 'Reclamação no #' || p.num, left(p_dados->>'motivo', 100), lg); perform privado.avisa(null, null, 'admin', 'Reclamação no #' || p.num, left(p_dados->>'motivo', 100), '/a/pedido/' || p.id);
  when p_acao = 'devolucao_caiu' and cli then
    select * into d from public.devolucoes where pedido = p.id; perform privado.exige(d.status = 'feita', 'Ainda não avisaram a devolução.');
    if (p_dados->>'sim')::boolean then update public.devolucoes set status = 'confirmada' where pedido = p.id;
    else update public.devolucoes set status = 'pendente', nao_caiu = true where pedido = p.id; if d.quem = 'Loja' then perform privado.avisa(null, p.loja, null, 'A devolução do #' || p.num || ' não caiu', 'Confira o Pix no seu banco.', lg); end if;
      perform privado.avisa(null, null, 'admin', 'Devolução do #' || p.num || ' não caiu', d.quem || ' avisou, mas o cliente não recebeu.', '/a/devolucoes'); end if;
  when p_acao = 'avaliar' and cli then
    perform privado.exige(p.status = 'concluido' and (p_dados->>'nota')::int between 1 and 5, 'Este pedido ainda não pode ser avaliado.'); update public.pedidos set nota = (p_dados->>'nota')::int, comentario = left(p_dados->>'comentario', 500) where id = p.id;
  /* loja */
  when p_acao = 'confirmar' and loj then
    perform privado.exige(p.status in ('aguardando_loja','aguardando_pix'), 'Este pedido já foi respondido.');
    update public.pedidos set nao_achou = null, t = case when t ? 'aguardando_loja' then t else t || jsonb_build_object('aguardando_loja', now()) end where id = p.id;
    if p.status = 'aguardando_pix' and p.cupom is not null then update public.cupons set usos = usos + 1 where loja = p.loja and codigo = p.cupom; end if;
    perform privado.vai(p.id, 'preparo', now()); perform privado.avisa(p.cliente, null, null, 'Pedido e pagamento confirmados', nl || ' já está preparando.', lk);
  when p_acao = 'nao_achei' and loj then
    perform privado.exige(p.status = 'aguardando_loja' and p.nao_achou is null, 'Este pedido já foi respondido.');
    if p.insistiu then perform privado.encerra(p, 'cancelado', 'A loja não achou o Pix', now(), false); perform privado.avisa(p.cliente, null, null, 'Pedido #' || p.num || ' cancelado', 'A loja não achou o Pix.', lk);
    else update public.pedidos set nao_achou = now(), prazo = now() + make_interval(mins => c.aceitar_min) where id = p.id; perform privado.avisa(p.cliente, null, null, 'A loja não achou seu Pix', 'Confira no seu banco e responda em ' || c.aceitar_min || ' minutos.', lk); end if;
  when p_acao = 'recusar' and loj then
    perform privado.exige(p.status in ('aguardando_loja','aguardando_pix'), 'Este pedido já foi respondido.'); perform privado.exige(coalesce(trim(p_dados->>'motivo'), '') <> '', 'Diga o motivo.'); perform privado.encerra(p, 'recusado', left(p_dados->>'motivo', 200), now(), p.t ? 'aguardando_loja');
    update public.produtos set ativo = false where loja = p.loja and id in (select value::uuid from jsonb_array_elements_text(coalesce(p_dados->'esgotados', '[]')));
    perform privado.avisa(p.cliente, null, null, 'A loja não aceitou o pedido', case when p.t ? 'aguardando_loja' then nl || ' vai devolver ' || privado.rs(p.total) || ' para você.' else 'Não faça o Pix deste pedido.' end, lk);
  when p_acao = 'pronto' and loj then
    perform privado.exige(p.status = 'preparo', 'Este pedido não está em preparo.'); perform privado.vai(p.id, 'pronto', now()); perform privado.avisa(p.cliente, null, null, case when p.modo = 'retirada' then 'Pode retirar suas compras' else 'Seu pedido está pronto' end, nl, lk);
  when p_acao = 'saiu' and (loj or coo) then
    perform privado.exige(p.status = 'pronto' and p.modo <> 'retirada', 'O pedido ainda não está pronto para sair.'); if p.modo = 'vupt' then perform privado.exige(k.st = 'recebida', 'Falta o entregador confirmar que recebeu o frete.'); end if;
    perform privado.vai(p.id, 'caminho', now()); perform privado.avisa(p.cliente, null, null, 'Seu pedido saiu para entrega', nl, lk);
  when p_acao = 'concluir' and (loj or coo or meu) then
    perform privado.exige(p.status = case when p.modo = 'retirada' then 'pronto' else 'caminho' end, 'Este pedido ainda não pode ser concluído.');
    if p.modo = 'retirada' then
      -- 9 mil combinações: depois de 5 erros a loja espera, para ninguém descobrir o código tentando
      v := coalesce((p.t->>'erros')::int, 0); if v >= 5 and (p.t->>'erro_em')::timestamptz > now() - interval '15 minutes' then return privado.fez(p_op, '{"ok":false,"erro":"Muitos códigos errados. Espere 15 minutos."}'); end if;
      if not exists (select 1 from public.pedido_codigos where pedido = p.id and codigo = trim(coalesce(p_dados->>'codigo', ''))) then
        update public.pedidos set t = t || jsonb_build_object('erros', case when v >= 5 then 1 else v + 1 end, 'erro_em', now()) where id = p.id; return privado.fez(p_op, '{"ok":false,"erro":"Código errado. Peça os 4 números ao cliente."}'); end if;
    elsif p.modo = 'vupt' then perform privado.exige(coo or meu, 'Quem confirma é a coordenação, o entregador ou o cliente.'); end if;
    perform privado.vai(p.id, 'concluido', now()); perform privado.avisa(p.cliente, null, null, 'Pedido entregue', 'Conte como foi.', lk);
  when p_acao = 'responder_avaliacao' and loj then perform privado.exige(p.nota is not null, 'Ainda não há avaliação.'); update public.pedidos set resposta_loja = left(p_dados->>'texto', 500) where id = p.id;
  when p_acao = 'responder_reclamacao' and loj then update public.reclamacoes set resposta = left(p_dados->>'texto', 1000) where pedido = p.id and status = 'aberta'; perform privado.exige(found, 'Não há reclamação aberta.');
  /* corrida */
  when p_acao = 'pedir_moto' and loj then
    perform privado.exige(p.modo = 'vupt' and p.status in ('preparo','pronto'), 'Este pedido não precisa de mototáxi agora.'); perform privado.exige(k.pedido is null, 'O mototáxi já foi solicitado.');
    insert into public.corridas(pedido, loja, origem, destino, frete) values (p.id, p.loja, nl, coalesce((select nome from public.lugares where id = p.lugar), ''), p.frete);
    x := nl || ', ' || privado.rs(p.frete); perform privado.avisa(null, null, 'entregas', 'Corrida #' || p.num, x, '/e/corrida/' || p.id);
    perform privado.avisa(usuario, null, null, 'Corrida nova', x, '/t/corrida/' || p.id) from public.entregadores where usuario is not null and ativo and situacao = 'livre';
  when p_acao = 'aceitar_corrida' and (coo or ent is not null) then
    perform privado.exige(k.st = 'pedida' and p.status in ('preparo','pronto'), 'Esta corrida já foi aceita.');
    select * into e from public.entregadores where id = case when coo and p_dados ? 'entregador' then (p_dados->>'entregador')::uuid else ent end; perform privado.exige(e.ativo, 'Entregador não encontrado.');
    perform privado.exige(e.situacao = 'livre', 'Este entregador está de folga.'); perform privado.exige(e.pix <> '', 'Falta a chave Pix do entregador.');
    update public.corridas set st = 'aceita', coord = e.id is distinct from ent, enviada = null, entregador = e.id, entregador_nome = e.nome, entregador_fone = e.fone, pix_chave = e.pix where pedido = p.id;
    perform privado.avisa(null, p.loja, null, e.nome || ' vai buscar o pedido', 'Pague ' || privado.rs(p.frete) || ' no Pix dele.', lg); perform privado.avisa(e.usuario, null, null, 'Corrida #' || p.num || ' é sua', 'Espere o Pix da loja antes de buscar.', '/t/corrida/' || p.id);
  when p_acao = 'recusar_corrida' and ent is not null then
    perform privado.exige(k.st = 'pedida', 'Esta corrida já foi aceita.'); update public.corridas set recusas = case when ent = any(recusas) then recusas else recusas || ent end where pedido = p.id returning * into k;
    if not exists (select 1 from public.entregadores where ativo and situacao = 'livre' and not (id = any(k.recusas))) then perform privado.avisa(null, p.loja, null, 'Ninguém aceitou a corrida ainda', 'Pedido #' || p.num || '. A coordenação foi avisada.', lg);
      perform privado.avisa(null, null, 'entregas', 'Corrida #' || p.num || ' sem entregador', 'Todos recusaram.', '/e/corrida/' || p.id); end if;
  when p_acao = 'soltar_corrida' and (coo or meu) then
    perform privado.exige(k.st = 'aceita', 'A loja já pagou o frete. Registre um problema.');
    update public.corridas set st = 'pedida', nao_caiu = false, coord = false, enviada = null, recusas = recusas || entregador, entregador = null, entregador_nome = null, entregador_fone = null, pix_chave = null where pedido = p.id;
    perform privado.avisa(null, p.loja, null, 'O entregador desistiu', 'Estamos buscando outro. Não pague ainda.', lg);
  when p_acao = 'mandei_corrida' and coo then perform privado.exige(k.st <> 'pedida', 'Escolha o entregador primeiro.'); update public.corridas set enviada = now() where pedido = p.id;
  when p_acao = 'paguei_frete' and loj then
    perform privado.exige(k.st = 'aceita', 'Ainda não há entregador para pagar.'); update public.corridas set st = 'paga', nao_caiu = false where pedido = p.id; select * into e from public.entregadores where id = k.entregador;
    perform privado.avisa(e.usuario, null, null, 'A loja pagou o frete', 'Confira ' || privado.rs(p.frete) || ' na sua conta e confirme.', '/t/corrida/' || p.id); perform privado.avisa(null, null, 'entregas', 'Frete do #' || p.num || ' pago', 'Falta o entregador confirmar.', '/e/corrida/' || p.id);
  when p_acao = 'recebi_frete' and (coo or meu) then
    perform privado.exige(k.st = 'paga', 'A loja ainda não avisou o pagamento.');
    if (p_dados->>'sim')::boolean then update public.corridas set st = 'recebida' where pedido = p.id; perform privado.avisa(null, p.loja, null, 'O entregador recebeu o frete', 'Ele já pode buscar o pedido.', lg);
    else update public.corridas set st = 'aceita', nao_caiu = true where pedido = p.id; perform privado.avisa(null, p.loja, null, 'O frete do #' || p.num || ' não caiu', 'Confira o Pix no seu banco.', lg); end if;
  when p_acao = 'ocorrencia' and (loj or coo or meu) then
    perform privado.exige(p.modo = 'vupt', 'Só entregas VUPT têm ocorrência.'); perform privado.exige(coalesce(trim(p_dados->>'motivo'), '') <> '', 'Diga o motivo.'); perform privado.exige(not exists (select 1 from public.ocorrencias where pedido = p.id and status = 'aberta'), 'Já existe uma ocorrência aberta.');
    insert into public.ocorrencias(pedido, loja, motivo, texto) values (p.id, p.loja, left(p_dados->>'motivo', 100), left(coalesce(p_dados->>'texto', ''), 1000));
    perform privado.avisa(null, null, 'admin', 'Ocorrência no #' || p.num, left(p_dados->>'motivo', 100), '/a/ocorrencias'); perform privado.avisa(null, p.loja, null, 'Problema na entrega do #' || p.num, left(p_dados->>'motivo', 100), lg);
  /* devolução e decisões */
  when p_acao = 'devolvi' then
    select * into d from public.devolucoes where pedido = p.id for update; perform privado.exige(d.status = 'pendente', 'Não há devolução pendente.'); perform privado.exige(case when d.quem = 'Loja' then loj else coo or meu end, 'Quem recebeu o dinheiro é que avisa a devolução.');
    update public.devolucoes set status = 'feita', feita_em = now(), nao_caiu = false where pedido = p.id; perform privado.avisa(p.cliente, null, null, 'Devolveram ' || privado.rs(d.valor), 'Confira na sua conta e confirme.', lk);
  when p_acao = 'decidir_reclamacao' and adm then
    select * into rc from public.reclamacoes where pedido = p.id for update; perform privado.exige(rc.status = 'aberta', 'Não há reclamação aberta.'); v := (p_dados->>'devolver')::int; x := p_dados->>'responsavel';
    perform privado.exige(x in ('Loja','Entregador') and v >= 0 and v <= case when x = 'Entregador' then p.frete else p.total end, case when x = 'Entregador' then 'O entregador só recebeu o frete.' else 'Valor inválido.' end);
    perform privado.exige(v = 0 or not exists (select 1 from public.devolucoes where pedido = p.id), 'Este pedido já tem uma devolução.');
    update public.reclamacoes set status = 'resolvida', devolvido = v, responsavel = x, decisao = case when v > 0 then x || ' deve devolver ' || privado.rs(v) else 'Encerrada sem devolução' end where pedido = p.id returning * into rc;
    if v > 0 then insert into public.devolucoes(pedido, loja, valor, motivo, quem) values (p.id, p.loja, v, rc.motivo, x);
      if p.fatura is not null and x = 'Loja' then select * into ft from public.faturas where id = p.fatura; if ft.plano = 'porcentagem' then update public.lojas_privado set credito = credito + round(least(v, p.produtos - p.desconto) * ft.pct / 100)::int where loja = p.loja; end if; end if; end if;
    perform privado.registra(privado.meu_nome(), rc.decisao, 'Pedido #' || p.num); perform privado.avisa(p.cliente, null, null, 'Sua reclamação foi decidida', rc.decisao, lk);
    if x = 'Loja' or v = 0 then perform privado.avisa(null, p.loja, null, 'Reclamação do #' || p.num || ' encerrada', rc.decisao, lg); else perform privado.avisa(null, null, 'entregas', 'Reclamação do #' || p.num || ' encerrada', rc.decisao, '/e/corrida/' || p.id); end if;
  when p_acao = 'resolver_ocorrencia' and (adm or coo) then
    x := left(trim(coalesce(p_dados->>'decisao', '')), 500); perform privado.exige(x <> '', 'Escreva a decisão.'); update public.ocorrencias set status = 'resolvida', decisao = x where pedido = p.id and status = 'aberta'; perform privado.exige(found, 'Esta ocorrência já foi resolvida.');
    perform privado.registra(privado.meu_nome(), 'Resolveu ocorrência: ' || x, 'Pedido #' || p.num); perform privado.avisa(null, null, 'entregas', 'Ocorrência resolvida', x, '/e/ocorrencias');
  else perform privado.recusa('Você não pode fazer isso neste pedido.');
  end case;
  select * into p from public.pedidos where id = p.id; return privado.fez(p_op, jsonb_build_object('ok', true, 'id', p.id, 'status', p.status, 'prazo', p.prazo));
end $$;

revoke execute on all functions in schema public from public, anon;
grant execute on function public.criar_pedido(uuid, jsonb), public.pedido_acao(uuid, uuid, text, jsonb) to authenticated;
