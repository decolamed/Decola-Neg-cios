-- O que as telas precisam além das regras: gravar cadastros simples e as ações da administração.

-- Cadastros sem regra própria. Roda com o acesso de quem chama: as políticas e as colunas liberadas decidem.
-- O id nasce no aparelho, então mandar de novo só repete a mesma linha.
create function public.gravar(p_op uuid, p_tabela text, p_linha jsonb) returns jsonb language plpgsql security invoker set search_path = '' as $$
declare cols text; n int; u text := auth.uid(); begin
  if u is null then raise exception using errcode = 'P0001', message = 'Entre na sua conta.'; end if;
  if p_tabela = 'favoritos' then
    if (p_linha->>'sim')::boolean then insert into public.favoritos(loja) values (p_linha->>'loja') on conflict do nothing; else delete from public.favoritos where loja = p_linha->>'loja' and usuario = u; end if; return '{"ok":true}';
  elsif p_tabela = 'perfis' then
    update public.perfis set nome = coalesce(p_linha->>'nome', nome), fone = coalesce(p_linha->>'fone', fone) where id = u; if not found then insert into public.perfis(nome, fone) values (p_linha->>'nome', coalesce(p_linha->>'fone', '')); end if; return '{"ok":true}';
  elsif p_tabela = 'avisos' then
    update public.avisos set lido = true where not lido and id in (select value::uuid from jsonb_array_elements_text(p_linha->'ids')); return '{"ok":true}';
  elsif p_tabela not in ('enderecos','lojas','grupos','cupons','lancamentos','lugares') then raise exception using errcode = 'P0001', message = 'Cadastro desconhecido.'; end if;
  select string_agg(quote_ident(k), ', ') into cols from jsonb_object_keys(p_linha - 'id') k;
  if cols is null then return '{"ok":true}'; end if;
  execute format('select count(*) from public.%I where id::text = $1->>''id''', p_tabela) into n using p_linha;
  if n > 0 then
    execute format('update public.%1$I t set (%2$s) = (select %2$s from jsonb_populate_record(null::public.%1$I, $1)) where t.id::text = $1->>''id''', p_tabela, case when p_tabela in ('enderecos','lojas','lugares') then cols else (select string_agg(quote_ident(k), ', ') from jsonb_object_keys(p_linha - '{id,loja,codigo}'::text[]) k) end) using p_linha;
    get diagnostics n = row_count; if n = 0 then raise exception using errcode = 'P0001', message = 'Você não pode mudar isso.'; end if;
  elsif p_tabela = 'lojas' then raise exception using errcode = 'P0001', message = 'Loja não encontrada.';
  else execute format('insert into public.%1$I (id, %2$s) select id, %2$s from jsonb_populate_record(null::public.%1$I, $1)', p_tabela, cols) using p_linha; end if;
  return '{"ok":true}';
exception when unique_violation then raise exception using errcode = 'P0001', message = case when p_tabela = 'cupons' then 'Você já tem um cupom com este código.' else 'Este cadastro já existe.' end;
  when insufficient_privilege then raise exception using errcode = 'P0001', message = 'Você não pode mudar isso.';
end $$;

-- O entregador muda os próprios dados; a coordenação cadastra e muda os de todos. Ninguém religa o próprio acesso.
create function public.salvar_entregador(p_op uuid, p_dados jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare e public.entregadores; j jsonb; coo boolean := privado.vupt(array['admin','coordenador']); i uuid := (p_dados->>'id')::uuid; begin
  j := privado.ja_fez(p_op, 'salvar_entregador'); if j is not null then return j; end if;
  select * into e from public.entregadores where id = i for update; perform privado.exige(coo or (e.usuario = auth.uid() and e.ativo), 'Você não pode mudar este entregador.');
  if e.id is null then insert into public.entregadores(id, nome, placa, fone, pix) values (i, p_dados->>'nome', coalesce(p_dados->>'placa', ''), coalesce(p_dados->>'fone', ''), coalesce(p_dados->>'pix', ''));
  else update public.entregadores set nome = coalesce(p_dados->>'nome', nome), placa = coalesce(p_dados->>'placa', placa), fone = coalesce(p_dados->>'fone', fone), pix = coalesce(p_dados->>'pix', pix), situacao = coalesce(p_dados->>'situacao', situacao) where id = i; end if;
  return privado.fez(p_op, '{"ok":true}');
end $$;
create function public.escolher_cobranca(p_loja text, p_forma text) returns void language plpgsql security definer set search_path = '' as $$ begin perform privado.exige(p_loja in (select privado.lojas_com('dono')), 'Só o dono muda a cobrança.'); update public.lojas_privado set cobranca_forma = p_forma where loja = p_loja; end $$;
create function public.enviar_aviso(p_op uuid, p_para text, p_titulo text, p_texto text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare j jsonb; n int; begin
  j := privado.ja_fez(p_op, 'enviar_aviso'); if j is not null then return j; end if; perform privado.exige(privado.vupt(array['admin']), 'Só a administração faz isso.'); perform privado.exige(trim(p_titulo) <> '' and trim(p_texto) <> '', 'Escreva o aviso.');
  if p_para = 'lojas' then insert into public.avisos(loja, titulo, texto, link) select id, left(p_titulo, 50), left(p_texto, 240), '/g' from public.lojas; elsif p_para = 'entregas' then insert into public.avisos(area, titulo, texto, link) values ('entregas', left(p_titulo, 50), left(p_texto, 240), '/e');
  else insert into public.avisos(usuario, titulo, texto, link) select id, left(p_titulo, 50), left(p_texto, 240), '/' from public.perfis; end if; get diagnostics n = row_count;
  perform privado.registra(privado.meu_nome(), 'Enviou aviso: ' || left(p_titulo, 50), p_para); return privado.fez(p_op, jsonb_build_object('ok', true, 'enviados', n));
end $$;
create function public.julgar_vitrine(p_id uuid, p_manter boolean) returns void language plpgsql security definer set search_path = '' as $$
declare v public.vitrines; m text; begin
  perform privado.exige(privado.vupt(array['admin','atendimento']), 'Só a administração faz isso.'); select * into v from public.vitrines where id = p_id; select motivo into m from public.denuncias where vitrine = p_id and not resolvida order by em limit 1;
  update public.denuncias set resolvida = true where vitrine = p_id; if not p_manter and v.apagado_em is null then update public.vitrines set apagado_em = now() where id = p_id; perform privado.avisa(null, v.loja, null, 'Tiramos uma vitrine do ar', coalesce(m, 'Quebrou as regras.'), '/g/vitrine'); end if;
  perform privado.registra(privado.meu_nome(), case when p_manter then 'Manteve uma vitrine' else 'Tirou uma vitrine do ar' end, v.loja);
end $$;
create function public.admin_acesso(p_usuario text, p_ativo boolean) returns void language plpgsql security definer set search_path = '' as $$ begin
  perform privado.exige(privado.vupt(array['admin']), 'Só a administração faz isso.'); perform privado.exige(p_usuario <> auth.uid() and not exists (select 1 from public.equipe_vupt where usuario = p_usuario and papel = 'admin'), 'Este acesso não pode ser mudado por aqui.');
  update public.membros set ativo = p_ativo where usuario = p_usuario; update public.equipe_vupt set ativo = p_ativo where usuario = p_usuario; update public.entregadores set ativo = p_ativo where usuario = p_usuario;
  perform privado.registra(privado.meu_nome(), case when p_ativo then 'Religou o acesso' else 'Desligou o acesso' end, coalesce((select nome from public.perfis where id = p_usuario), p_usuario)); end $$;
create function public.salvar_config(p_dados jsonb) returns void language plpgsql security definer set search_path = '' as $$ begin
  perform privado.exige(privado.vupt(array['admin']), 'Só a administração faz isso.');
  update public.config set mensalidade = coalesce((p_dados->>'mensalidade')::int, mensalidade), pct = coalesce((p_dados->>'pct')::numeric, pct), vence_dia = coalesce((p_dados->>'vence_dia')::int, vence_dia), tolerancia = coalesce((p_dados->>'tolerancia')::int, tolerancia),
    aceitar_min = coalesce((p_dados->>'aceitar_min')::int, aceitar_min), pix_min = coalesce((p_dados->>'pix_min')::int, pix_min), ignorados_dias = coalesce((p_dados->>'ignorados_dias')::int, ignorados_dias), faixa = coalesce(p_dados->>'faixa', faixa) where id;
  perform privado.registra(privado.meu_nome(), 'Mudou planos, prazos ou faixa', 'Configurações'); end $$;

revoke execute on function public.gravar, public.salvar_entregador, public.escolher_cobranca, public.enviar_aviso, public.julgar_vitrine, public.admin_acesso, public.salvar_config from public, anon;
grant execute on function public.gravar, public.salvar_entregador, public.escolher_cobranca, public.enviar_aviso, public.julgar_vitrine, public.admin_acesso, public.salvar_config to authenticated;
