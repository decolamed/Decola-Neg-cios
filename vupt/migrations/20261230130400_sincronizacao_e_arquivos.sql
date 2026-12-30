-- Traz de uma vez só o que mudou desde a última vez. Roda com o acesso de quem chama: o isolamento vale igual.
-- O ponto volta 1 minuto para não perder uma gravação que ainda estava terminando; receber de novo não faz mal.
-- Com mais de 500 linhas numa tabela, a próxima página segue de onde esta parou.
create function public.puxar(p_desde timestamptz default null) returns jsonb language plpgsql stable security invoker set search_path = '' as $$
declare r jsonb := '{}'; t text; linhas jsonb; n int; ate timestamptz := now() - interval '1 minute'; u timestamptz; pag timestamptz; mais boolean := false; begin
  if auth.uid() is null then raise exception using errcode = 'P0001', message = 'Entre na sua conta.'; end if;
  foreach t in array array['perfis','lojas','lojas_privado','membros','grupos','produtos','variacoes','produtos_internos','enderecos','cupons','pedidos','corridas','devolucoes','reclamacoes','ocorrencias','vendas','lancamentos','vitrines','faturas','entregadores','avisos'] loop
    execute format('select coalesce(jsonb_agg(to_jsonb(x)), ''[]''), count(*), max(x.atualizado_em) from (select * from public.%I where atualizado_em >= $1 order by atualizado_em limit 500) x', t) into linhas, n, u using coalesce(p_desde, '-infinity'::timestamptz);
    if n > 0 then r := r || jsonb_build_object(t, linhas); end if; if n = 500 then mais := true; pag := least(pag, u); end if; -- least ignora vazio
  end loop;
  return jsonb_build_object('ate', coalesce(pag, ate), 'mais', mais, 'agora', now(), 'linhas', r, 'favoritos', (select coalesce(jsonb_agg(loja), '[]') from public.favoritos), 'codigos', (select coalesce(jsonb_object_agg(pedido, codigo), '{}') from public.pedido_codigos));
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
grant execute on function public.puxar, public.reservar_arquivo to authenticated;
grant execute on function public.confirmar_arquivo to service_role; grant select, update on public.arquivos to service_role;

-- Funções internas: só as que as regras de acesso usam ficam liberadas.
revoke execute on all functions in schema privado from public, anon, authenticated;
grant execute on function privado.vupt(text[]), privado.lojas_com(text), privado.meu_entregador(), privado.entregador_livre(), privado.pedidos_que_levo(), privado.meus_pedidos(), privado.loja_no_ar(text) to authenticated;
grant execute on function privado.loja_no_ar(text) to anon;
