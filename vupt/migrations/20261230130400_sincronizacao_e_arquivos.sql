-- Avaliações públicas, só com o primeiro nome. Visualizações, só das próprias lojas. Nomes da equipe, só para a administração.
create function privado.notas_publicas() returns jsonb language sql stable security definer set search_path = '' as
$$ select coalesce(jsonb_agg(x), '[]') from (select p.loja, p.nota, p.comentario, p.resposta_loja, split_part(p.nome, ' ', 1) nome, p.concluido_em, row_number() over (partition by p.loja order by p.concluido_em desc) n from public.pedidos p where p.nota is not null) x where x.n <= 20 $$;
create function privado.vistas_das_minhas() returns jsonb language sql stable security definer set search_path = '' as
$$ select coalesce(jsonb_object_agg(id, jsonb_build_array(v, t)), '{}') from (select v.id, count(x.usuario) v, count(*) filter (where x.tocou) t from public.vitrines v left join privado.vitrine_vistas x on x.vitrine = v.id where v.loja in (select privado.lojas_com('')) and v.em > now() - interval '7 days' group by v.id) y $$;
-- Quem vende ou atende precisa mostrar o Pix ao cliente, mas não vê CPF nem plano.
create function privado.pix_das_minhas() returns jsonb language sql stable security definer set search_path = '' as
$$ select coalesce(jsonb_object_agg(loja, jsonb_build_array(pix, titular)), '{}') from public.lojas_privado where loja in (select privado.lojas_com('vender')) or loja in (select privado.lojas_com('pedidos')) $$;
create function privado.equipe_nomes() returns jsonb language sql stable security definer set search_path = '' as
$$ select coalesce(jsonb_agg(jsonb_build_object('usuario', e.usuario, 'papel', e.papel, 'ativo', e.ativo, 'nome', coalesce(p.nome, 'Sem nome'))), '[]') from public.equipe_vupt e left join public.perfis p on p.id = e.usuario where privado.vupt(array['admin']) $$;

-- Traz de uma vez só o que mudou desde a última vez. Roda com o acesso de quem chama: o isolamento vale igual.
-- O ponto volta 1 minuto para não perder uma gravação que ainda estava terminando; receber de novo não faz mal.
-- Com mais de 500 linhas numa tabela, a próxima página segue de onde esta parou.
create function public.puxar(p_desde timestamptz default null) returns jsonb language plpgsql stable security invoker set search_path = '' as $$
declare r jsonb := '{}'; t text; linhas jsonb; n int; ate timestamptz := now() - interval '1 minute'; u timestamptz; pag timestamptz; mais boolean := false; tabs text[] := array['lojas','grupos','produtos','variacoes','cupons','vitrines']; begin
  -- visitante recebe só o que já é público
  if auth.uid() is not null then tabs := tabs || array['perfis','lojas_privado','membros','produtos_internos','enderecos','pedidos','corridas','devolucoes','reclamacoes','ocorrencias','vendas','lancamentos','faturas','entregadores','avisos']; end if;
  foreach t in array tabs loop
    execute format('select coalesce(jsonb_agg(to_jsonb(x)), ''[]''), count(*), max(x.atualizado_em) from (select * from public.%I where atualizado_em >= $1 order by atualizado_em limit 500) x', t) into linhas, n, u using coalesce(p_desde, '-infinity'::timestamptz);
    if n > 0 then r := r || jsonb_build_object(t, linhas); end if; if n = 500 then mais := true; pag := least(pag, u); end if; -- least ignora vazio
  end loop;
  r := jsonb_build_object('ate', coalesce(pag, ate), 'mais', mais, 'agora', now(), 'linhas', r, 'config', (select to_jsonb(c) from public.config c), 'lugares', (select jsonb_agg(l order by l.preco) from public.lugares l), 'categorias', (select jsonb_agg(nome order by ordem) from public.categorias))
    || case when p_desde is null then jsonb_build_object('avaliacoes', privado.notas_publicas()) else '{}' end;
  if auth.uid() is null then return r; end if;
  return r || jsonb_build_object('favoritos', (select coalesce(jsonb_agg(loja), '[]') from public.favoritos), 'codigos', (select coalesce(jsonb_object_agg(pedido, codigo), '{}') from public.pedido_codigos),
      'papel', (select papel from public.equipe_vupt where usuario = auth.uid() and ativo), 'vistas', privado.vistas_das_minhas(), 'pix', privado.pix_das_minhas(),
      'admin', case when privado.vupt(array['admin','atendimento']) then jsonb_build_object('equipe', privado.equipe_nomes(), 'denuncias', (select coalesce(jsonb_agg(d), '[]') from public.denuncias d where not resolvida), 'registro', (select coalesce(jsonb_agg(x), '[]') from (select * from public.registro order by id desc limit 300) x)) end);
end $$;

-- Reserva o lugar do arquivo. Quem assina o envio ao S3 é a função de servidor, que ainda não existe.
create function public.reservar_arquivo(p_uso text, p_tipo text, p_tamanho int, p_loja text default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u text := privado.eu(); pub boolean := p_uso in ('logo','capa','produto','vitrine','sobre'); ext text; ch text; begin
  perform privado.exige(p_uso in ('logo','capa','produto','vitrine','sobre','documento','comprovante','reclamacao'), 'Tipo de uso inválido.');
  ext := case p_tipo when 'image/webp' then 'webp' when 'image/jpeg' then 'jpg' when 'image/png' then 'png' when 'application/pdf' then 'pdf' end; perform privado.exige(ext is not null and (ext <> 'pdf' or not pub), 'Envie uma foto JPG, PNG ou WebP.');
  perform privado.exige(p_tamanho between 1 and case when pub then 1048576 else 5242880 end, 'Arquivo grande demais.');
  if p_loja is not null then perform privado.exige(p_loja in (select privado.lojas_com(case p_uso when 'produto' then 'produtos' when 'documento' then 'dono' when 'comprovante' then 'financeiro' else 'loja' end)), 'Você não pode enviar arquivos por esta loja.');
  else perform privado.exige(p_uso = 'reclamacao', 'Escolha a loja.'); end if;
  perform pg_advisory_xact_lock(hashtext(coalesce(p_loja, u)));
  perform privado.exige(coalesce((select sum(tamanho) from public.arquivos where status <> 'apagado' and (status = 'pronto' or em > now() - interval '1 hour') and case when p_loja is null then usuario = u and loja is null else loja = p_loja end), 0) + p_tamanho <= case when p_loja is null then 20971520 else 209715200 end, 'O espaço para arquivos acabou.');
  ch := case when pub then 'publico/' else 'privado/' end || case when p_loja is null then 'pessoas/' || encode(sha256(u::bytea), 'hex') else 'lojas/' || p_loja end || '/' || p_uso || '/' || gen_random_uuid() || '.' || ext;
  insert into public.arquivos(chave, loja, usuario, uso, publico, tipo, tamanho) values (ch, p_loja, u, p_uso, pub, p_tipo, p_tamanho); return jsonb_build_object('chave', ch, 'publico', pub);
end $$;
create function public.confirmar_arquivo(p_chave text, p_tamanho int) returns boolean language sql set search_path = '' as $$ update public.arquivos set status = 'pronto', tamanho = p_tamanho where chave = p_chave and status = 'reservado' returning true $$;

revoke execute on function public.puxar, public.reservar_arquivo, public.confirmar_arquivo from public, anon, authenticated;
grant execute on function public.puxar, public.reservar_arquivo to authenticated; grant execute on function public.puxar to anon;
grant execute on function public.confirmar_arquivo to service_role; grant select, update on public.arquivos to service_role;

-- Funções internas: só as que as regras de acesso usam ficam liberadas.
revoke execute on all functions in schema privado from public, anon, authenticated;
grant execute on function privado.vupt(text[]), privado.lojas_com(text), privado.meu_entregador(), privado.entregador_livre(), privado.pedidos_que_levo(), privado.meus_pedidos(), privado.loja_no_ar(text), privado.notas_publicas(), privado.vistas_das_minhas(), privado.pix_das_minhas(), privado.equipe_nomes() to authenticated;
grant execute on function privado.loja_no_ar(text), privado.notas_publicas() to anon;
