-- Entra como cada pessoa, com o papel real do banco, e tenta o que pode e o que não pode.
\set ON_ERROR_STOP 1
\set QUIET 1
create schema t; create table t.r(id serial, ok boolean, nome text, veio text); create table t.v(k text primary key, v text);
-- roda um comando como a pessoa (null = visitante) e devolve o resultado ou "ERRO: ..."
create function t.como(u text, q text) returns text language plpgsql as $$ declare s text; begin
  begin perform set_config('teste.uid', coalesce(u, ''), true); perform set_config('role', case when u is null then 'anon' else 'authenticated' end, true); if q ~* '^select| returning ' then execute q into s; else execute q; end if; perform set_config('role', 'none', true); return s;
  exception when others then return 'ERRO: ' || sqlerrm; end; end $$;
create function t.eh(nome text, veio text, quero text) returns void language sql as $$ insert into t.r(ok, nome, veio) values (coalesce(veio like quero, false), nome, veio) $$;
create function t.g(kk text) returns text language sql as $$ select v from t.v where k = kk $$;
create function t.op() returns text language sql as $$ select quote_literal(gen_random_uuid()) || '::uuid' $$;
create function t.acao(u text, ped text, a text, d jsonb default '{}') returns text language sql as $$ select t.como(u, format('select public.pedido_acao(gen_random_uuid(), %L, %L, %L)', ped, a, d)) $$;
create function t.st(ped text) returns text language sql as $$ select status from public.pedidos where id = ped::uuid $$;
create function t.pede(u text, l text, d jsonb) returns text language plpgsql as $$ declare s text; begin s := t.como(u, format('select public.criar_pedido(gen_random_uuid(), %L)', jsonb_build_object('loja', l, 'nome', 'Maria Almeida', 'fone', '74900000001') || d)); return case when s like 'ERRO%' then s else s::jsonb->'pedido'->>'id' end; end $$;

insert into auth."user"(id, email, name) select x, x || '@t.br', x from unnest(array['maria','pedro','ana','bia','gil','tiago','nando','jose','leo','chefe','curioso']) x;
insert into public.equipe_vupt(usuario, papel) values ('chefe','admin'),('nando','coordenador');
select t.como(x, format('insert into public.perfis(nome) values (%L)', initcap(x))) from unnest(array['maria','pedro','ana','bia','gil','tiago','nando','jose','leo','chefe']) x \g /dev/null
do $$ declare b jsonb := '{"cat":"Lanches","doc":"12345678901","fone":"74900000002","endereco":"Rua A, 1","pix":"chave-sabor","titular":"Ana","cobranca_forma":"cartao","aceite":true,"entrega_propria":true,"entrega_preco":300,"horario":[{"abre":"00:00","fecha":"00:00","on":true},{"abre":"00:00","fecha":"00:00","on":true},{"abre":"00:00","fecha":"00:00","on":true},{"abre":"00:00","fecha":"00:00","on":true},{"abre":"00:00","fecha":"00:00","on":true},{"abre":"00:00","fecha":"00:00","on":true},{"abre":"00:00","fecha":"00:00","on":true}]}'; s text; pa text := gen_random_uuid(); pb text := gen_random_uuid(); gr text := gen_random_uuid(); p text; c text; v text; op text; n int; e1 text := gen_random_uuid(); e2 text := gen_random_uuid(); t1 text; begin
  /* abrir loja */
  perform t.eh('visitante não abre loja', t.como(null, format('select public.criar_loja(gen_random_uuid(), %L)', b)), 'ERRO: permission denied%');
  perform t.eh('cadastro incompleto diz o que falta', t.como('ana', format('select public.criar_loja(gen_random_uuid(), %L)', b || '{"id":"sabor","nome":"Sabor","pix":"","aceite":false}')), '%Falta: Chave Pix, Aceite%');
  perform t.eh('loja A abre', t.como('ana', format('select public.criar_loja(gen_random_uuid(), %L)', b || '{"id":"sabor","nome":"Sabor da Ana"}')), '%"ok": true%');
  perform t.eh('loja B abre', t.como('bia', format('select public.criar_loja(gen_random_uuid(), %L)', b || '{"id":"flor","nome":"Flor da Bia","pix":"chave-flor"}')), '%"ok": true%');
  perform t.eh('endereço de loja repetido', t.como('bia', format('select public.criar_loja(gen_random_uuid(), %L)', b || '{"id":"sabor","nome":"Outra"}')), '%já existe%');
  perform t.como('ana', 'update public.lojas set aberta = true where id = ''sabor'''); perform t.como('bia', 'update public.lojas set aberta = true where id = ''flor''');
  perform t.como('ana', format('insert into public.grupos(id, loja, nome, min, max, opcoes) values (%L, ''sabor'', ''Extras'', 0, 2, ''[{"nome":"Queijo","preco":200,"ativo":true},{"nome":"Ovo","preco":100,"ativo":false}]'')', gr));
  perform t.eh('produto da loja A', t.como('ana', format('select public.salvar_produto(gen_random_uuid(), ''sabor'', %L)', jsonb_build_object('id', pa, 'nome', 'Pão', 'preco', 1000, 'estoque', 5, 'minimo', 2, 'codigo', 'X1', 'grupos', jsonb_build_array(jsonb_build_object('id', gr))))), '%"ok": true%');
  perform t.eh('produto da loja B com variação', t.como('bia', format('select public.salvar_produto(gen_random_uuid(), ''flor'', %L)', jsonb_build_object('id', pb, 'nome', 'Vestido', 'preco', 8000, 'variacoes', '[{"nome":"P","estoque":1},{"nome":"M","estoque":3}]'::jsonb))), '%"ok": true%');

  /* uma loja não toca na outra */
  perform t.eh('B não muda produto da A', t.como('bia', format('select public.salvar_produto(gen_random_uuid(), ''flor'', %L)', jsonb_build_object('id', pa, 'nome', 'Pirata', 'preco', 1))), '%Produto não encontrado%');
  perform t.eh('B não grava produto na loja A', t.como('bia', format('select public.salvar_produto(gen_random_uuid(), ''sabor'', %L)', '{"nome":"Pirata","preco":1}')), '%não pode mudar%');
  perform t.eh('ninguém muda produto direto na tabela', t.como('bia', 'update public.produtos set preco = 1 returning 1'), 'ERRO: permission denied%');
  perform t.eh('B não muda a loja A', coalesce(t.como('bia', 'update public.lojas set nome = ''Hackeada'' where id = ''sabor'' returning nome'), 'nada'), 'nada');
  perform t.eh('B não lê CPF, Pix e plano da A', t.como('bia', 'select count(*) from public.lojas_privado where loja = ''sabor'''), '0');
  perform t.eh('dono lê os próprios dados', t.como('ana', 'select doc from public.lojas_privado'), '12345678901');
  perform t.eh('B não lê código e mínimo do estoque da A', t.como('bia', 'select count(*) from public.produtos_internos where loja = ''sabor'''), '0');
  perform t.eh('B não mexe no estoque da A', t.como('bia', format('select public.mudar_estoque(gen_random_uuid(), %L, 5)', pa)), '%não encontrado%');
  perform t.eh('B não vende pela A', t.como('bia', format('select public.vender(gen_random_uuid(), ''sabor'', %L)', jsonb_build_object('itens', jsonb_build_array(jsonb_build_object('pid', pa, 'qtd', 1))))), '%não pode vender%');
  perform t.eh('B não cria opção na A', t.como('bia', 'insert into public.grupos(loja, nome) values (''sabor'', ''x'') returning 1'), 'ERRO: new row violates%');
  perform t.eh('B não cria cupom na A', t.como('bia', 'insert into public.cupons(loja, codigo, tipo, valor, ate) values (''sabor'', ''FURO'', ''pct'', 100, now() + interval ''1 day'') returning 1'), 'ERRO: new row violates%');
  perform t.eh('B não lança no caixa da A', t.como('bia', 'insert into public.lancamentos(loja, tipo, descricao, valor) values (''sabor'', ''saida'', ''x'', 1) returning 1'), 'ERRO: new row violates%');
  perform t.eh('B não publica pela A', t.como('bia', 'select public.publicar_vitrine(gen_random_uuid(), ''sabor'', ''{"texto":"oi"}'')'), '%não pode publicar%');
  perform t.eh('dono não se desbloqueia', t.como('ana', 'update public.lojas set bloqueada = false where id = ''sabor'' returning 1'), 'ERRO: permission denied%');
  perform t.eh('dono não muda plano nem crédito na mão', t.como('ana', 'update public.lojas_privado set credito = 99999 returning 1'), 'ERRO: permission denied%');
  perform t.eh('B não troca o Pix da A', t.como('bia', 'select public.mudar_pix(''sabor'', ''chave-da-bia'', ''Bia'')'), '%Só o dono%');
  perform t.eh('foto não entra dentro do banco', t.como('ana', 'update public.lojas set logo = ''data:image/png;base64,xx'' where id = ''sabor'' returning 1'), 'ERRO:%check constraint%');

  /* visitante */
  perform t.eh('visitante vê as lojas', t.como(null, 'select count(*) from public.lojas'), '2');
  perform t.eh('visitante vê os produtos', t.como(null, 'select count(*) from public.produtos'), '2');
  foreach s in array array['pedidos','lojas_privado','perfis','enderecos','avisos','vendas','membros','faturas','entregadores','equipe_vupt','registro','pedido_codigos','corridas','arquivos'] loop perform t.eh('visitante não lê ' || s, t.como(null, 'select count(*) from public.' || s), 'ERRO: permission denied%'); end loop;
  perform t.eh('ninguém lê os convites', t.como('chefe', 'select count(*) from privado.convites'), 'ERRO: permission denied%');
  perform t.eh('função interna não é chamável', t.como('maria', 'select privado.registra(''x'',''y'',''z'')'), 'ERRO: permission denied%');

  /* equipe */
  c := t.como('ana', 'select public.convidar(''sabor'', ''funcionario'', ''Tiago'', array[''vender''])');
  perform t.eh('convite entra', t.como('tiago', format('select public.aceitar_convite(%L)', c)), '%"loja": "sabor"%'); perform t.eh('convite vale uma vez', t.como('curioso', format('select public.aceitar_convite(%L)', c)), '%não vale mais%');
  perform t.eh('funcionário não convida', t.como('tiago', 'select public.convidar(''sabor'', ''gerente'')'), '%não pode mudar a equipe%');
  c := t.como('ana', 'select public.convidar(''sabor'', ''funcionario'', ''Gil'', array[''equipe'',''vender''])'); perform t.como('gil', format('select public.aceitar_convite(%L)', c));
  perform t.eh('ninguém dá permissão que não tem', t.como('gil', 'select public.convidar(''sabor'', ''funcionario'', ''x'', array[''financeiro''])'), '%permissão que não tem%');
  perform t.eh('ninguém aumenta o próprio acesso', t.como('gil', 'select public.mudar_membro(''sabor'', ''gil'', array[''financeiro''], true)'), '%não pode ser mudada%');
  perform t.eh('dono não perde o acesso pela equipe', t.como('gil', 'select public.mudar_membro(''sabor'', ''ana'', ''{}'', false)'), '%não pode ser mudada%');
  perform t.eh('funcionário sem permissão não vê CPF e Pix', t.como('tiago', 'select count(*) from public.lojas_privado'), '0');
  perform t.eh('funcionário sem permissão não muda produto', t.como('tiago', format('select public.mudar_estoque(gen_random_uuid(), %L, 5)', pa)), '%não encontrado%');
  perform t.eh('cliente não vira administrador', t.como('maria', 'insert into public.equipe_vupt values (''maria'',''admin'') returning 1'), 'ERRO: permission denied%');
  perform t.eh('coordenador não vira administrador', coalesce(t.como('nando', 'update public.equipe_vupt set papel = ''admin'' where usuario = ''nando'' returning 1'), 'nada'), 'nada');
  perform t.eh('coordenador não convida administrador', t.como('nando', 'select public.convidar(null, ''admin'')'), '%Só a administração%');

  /* pedido completo com mototáxi */
  perform t.eh('preço vem do banco, não do celular', t.como('maria', format('select (public.criar_pedido(gen_random_uuid(), %L)->''pedido''->>''total'')', jsonb_build_object('loja','sabor','nome','Maria','fone','74','modo','vupt','endereco','Rua B, 2','lugar','sede','total',1,'itens',jsonb_build_array(jsonb_build_object('pid',pa,'qtd',2,'unit',1,'adic',jsonb_build_array('Extras: Queijo')))))), '3000');
  perform t.eh('estoque baixou', (select estoque::text from public.produtos where id = pa::uuid), '3');
  perform t.eh('não vende mais que o estoque', t.pede('pedro', 'sabor', jsonb_build_object('modo','retirada','itens',jsonb_build_array(jsonb_build_object('pid',pa,'qtd',4)))), '%Só restam 3%');
  perform t.eh('opção desligada não passa', t.pede('pedro', 'sabor', jsonb_build_object('modo','retirada','itens',jsonb_build_array(jsonb_build_object('pid',pa,'qtd',1,'adic',jsonb_build_array('Extras: Ovo'))))), '%não está disponível%');
  perform t.eh('produto de outra loja não entra', t.pede('pedro', 'sabor', jsonb_build_object('modo','retirada','itens',jsonb_build_array(jsonb_build_object('pid',pb,'qtd',1)))), '%uma loja só%');
  perform t.eh('fora da área da Entrega VUPT', t.pede('pedro', 'sabor', jsonb_build_object('modo','vupt','endereco','x','lugar','lage','itens',jsonb_build_array(jsonb_build_object('pid',pa,'qtd',1)))), '%não chega%');
  select id::text into p from public.pedidos;
  perform t.eh('cliente vê o próprio pedido', t.como('maria', 'select count(*) from public.pedidos'), '1'); perform t.eh('loja A vê o pedido', t.como('ana', 'select count(*) from public.pedidos'), '1');
  perform t.eh('loja B não vê o pedido da A', t.como('bia', 'select count(*) from public.pedidos'), '0'); perform t.eh('outro cliente não vê', t.como('pedro', 'select count(*) from public.pedidos'), '0'); perform t.eh('funcionário só de balcão não vê', t.como('tiago', 'select count(*) from public.pedidos'), '0');
  perform t.eh('ninguém muda pedido direto', t.como('ana', 'update public.pedidos set status = ''concluido'' returning 1'), 'ERRO: permission denied%');
  perform t.eh('outro cliente não age no pedido', t.acao('pedro', p, 'cancelar'), '%Pedido não encontrado%'); perform t.eh('loja B não aceita pedido da A', t.acao('bia', p, 'confirmar'), '%Pedido não encontrado%');
  perform t.eh('cliente não confirma o próprio Pix', t.acao('maria', p, 'confirmar'), '%não pode fazer isso%');
  perform t.acao('maria', p, 'informar_pix'); perform t.eh('cliente avisou o Pix', t.st(p), 'aguardando_loja'); perform t.acao('ana', p, 'confirmar'); perform t.eh('loja aceitou', t.st(p), 'preparo');
  perform t.como('nando', format('insert into public.entregadores(id, nome, pix, fone) values (%L, ''José'', ''pix-jose'', ''74''), (%L, ''Léo'', ''pix-leo'', ''74'')', e1, e2));
  c := t.como('nando', format('select public.convidar(null, ''entregador'', ''José'', ''{}'', %L)', e1)); perform t.como('jose', format('select public.aceitar_convite(%L)', c)); c := t.como('nando', format('select public.convidar(null, ''entregador'', ''Léo'', ''{}'', %L)', e2)); perform t.como('leo', format('select public.aceitar_convite(%L)', c));
  perform t.eh('entregador vê só a própria ficha', t.como('jose', 'select count(*) from public.entregadores'), '1'); perform t.eh('cliente não lista entregadores', t.como('maria', 'select count(*) from public.entregadores'), '0');
  perform t.acao('ana', p, 'pedir_moto');
  perform t.eh('corrida aberta aparece para o entregador', t.como('jose', 'select destino from public.corridas'), 'Campo Formoso, cidade'); perform t.eh('mas sem o endereço do cliente', t.como('jose', 'select count(*) from public.pedidos'), '0');
  perform t.acao('jose', p, 'aceitar_corrida'); perform t.eh('quem aceitou vê o endereço', t.como('jose', 'select endereco from public.pedidos'), 'Rua B, 2'); perform t.eh('o outro entregador não vê', t.como('leo', 'select (select count(*) from public.pedidos) + (select count(*) from public.corridas)'), '0');
  perform t.eh('o outro entregador não toma a corrida', t.acao('leo', p, 'aceitar_corrida'), 'ERRO%'); perform t.eh('loja vê o Pix do entregador', t.como('ana', 'select pix_chave from public.corridas'), 'pix-jose'); perform t.eh('cliente não vê a corrida', t.como('maria', 'select count(*) from public.corridas'), '0');
  perform t.acao('ana', p, 'pronto'); perform t.eh('não sai sem o frete confirmado', t.acao('ana', p, 'saiu'), '%recebeu o frete%'); perform t.acao('ana', p, 'paguei_frete'); perform t.acao('jose', p, 'recebi_frete', '{"sim":true}'); perform t.acao('ana', p, 'saiu'); perform t.eh('saiu', t.st(p), 'caminho');
  perform t.eh('loja não conclui entrega do mototáxi', t.acao('ana', p, 'concluir'), '%Quem confirma%'); perform t.acao('maria', p, 'recebi'); perform t.eh('cliente recebeu', t.st(p), 'concluido');
  update public.pedidos set atualizado_em = now() where id = p::uuid; alter table public.pedidos disable trigger toca; update public.pedidos set atualizado_em = now() - interval '2 days' where id = p::uuid; alter table public.pedidos enable trigger toca;
  perform t.eh('depois de 1 dia o entregador perde o endereço', t.como('jose', 'select count(*) from public.pedidos'), '0'); perform t.eh('mas mantém o ganho', t.como('jose', 'select frete from public.corridas'), '600');
  perform t.acao('maria', p, 'avaliar', '{"nota":5,"comentario":"Bom"}'); perform t.eh('avaliação pública só com o primeiro nome', t.como(null, 'select nome || nota from public.avaliacoes(''sabor'')'), 'Maria5');
  perform t.acao('maria', p, 'reclamar', '{"motivo":"Veio frio","valor":1000}'); perform t.eh('loja não decide reclamação', t.acao('ana', p, 'decidir_reclamacao', '{"devolver":0,"responsavel":"Loja"}'), '%não pode fazer isso%');
  perform t.acao('chefe', p, 'decidir_reclamacao', '{"devolver":1000,"responsavel":"Loja"}'); perform t.eh('devolução aberta para a loja', (select quem || valor || status from public.devolucoes), 'Loja1000pendente');
  perform t.acao('ana', p, 'devolvi'); perform t.acao('maria', p, 'devolucao_caiu', '{"sim":true}'); perform t.eh('devolução confirmada', (select status from public.devolucoes), 'confirmada');

  /* retirada: o código */
  p := t.pede('pedro', 'flor', jsonb_build_object('modo','retirada','itens',jsonb_build_array(jsonb_build_object('pid',pb,'qtd',1,'vid',(select id from public.variacoes where nome = 'P')))));
  perform t.eh('variação sem estoque', t.pede('maria', 'flor', jsonb_build_object('modo','retirada','itens',jsonb_build_array(jsonb_build_object('pid',pb,'qtd',1,'vid',(select id from public.variacoes where nome = 'P'))))), '%Só restam 0%');
  perform t.eh('cliente vê o código', t.como('pedro', 'select length(codigo) from public.pedido_codigos'), '4'); perform t.eh('a loja não vê o código', t.como('bia', 'select count(*) from public.pedido_codigos'), '0');
  perform t.acao('pedro', p, 'informar_pix'); perform t.acao('bia', p, 'confirmar'); perform t.acao('bia', p, 'pronto'); select codigo into c from public.pedido_codigos where pedido = p::uuid;
  for n in 1..5 loop perform t.eh('código errado ' || n, t.acao('bia', p, 'concluir', '{"codigo":"0000"}'), '%Código errado%'); end loop;
  perform t.eh('depois de 5 erros nem o certo passa', t.acao('bia', p, 'concluir', jsonb_build_object('codigo', c)), '%Espere 15 minutos%'); update public.pedidos set t = t || jsonb_build_object('erro_em', now() - interval '16 minutes') where id = p::uuid;
  perform t.acao('bia', p, 'concluir', jsonb_build_object('codigo', c)); perform t.eh('código certo conclui', t.st(p), 'concluido');

  /* repetição, prazos e punição */
  op := gen_random_uuid(); s := t.como('maria', format('select public.criar_pedido(%L, %L)', op, jsonb_build_object('loja','sabor','nome','M','fone','7','modo','retirada','itens',jsonb_build_array(jsonb_build_object('pid',pa,'qtd',1))))); select count(*) into n from public.pedidos;
  perform t.eh('pedido enviado 2 vezes vale 1', t.como('maria', format('select public.criar_pedido(%L, %L)', op, '{}')), '%"repetida": true%'); perform t.eh('sem pedido a mais', (select count(*)::text from public.pedidos), n::text); perform t.eh('número da operação de outro não serve', t.como('pedro', format('select public.criar_pedido(%L, %L)', op, '{}')), '%já usado%');
  p := s::jsonb->'pedido'->>'id'; select estoque into n from public.produtos where id = pa::uuid; update public.pedidos set prazo = now() - interval '1 minute' where id = p::uuid; perform t.eh('Pix fora do prazo', t.acao('maria', p, 'informar_pix'), '%"ok": false%'); perform t.eh('pedido venceu', t.st(p), 'pix_vencido'); perform t.eh('estoque voltou', (select estoque::text from public.produtos where id = pa::uuid), (n + 1)::text);
  for n in 1..2 loop p := t.pede('maria', 'sabor', jsonb_build_object('modo','retirada','itens',jsonb_build_array(jsonb_build_object('pid',pa,'qtd',1)))); perform t.acao('maria', p, 'informar_pix'); update public.pedidos set prazo = now() - interval '1 minute' where id = p::uuid; perform t.como('pedro', 'select public.relogio()'); perform t.eh('ignorado ' || n, t.st(p), 'ignorado');
    if n = 1 then perform t.eh('1º ignorado fecha até amanhã', (select (fechada_ate > now() and not bloqueada)::text from public.lojas where id = 'sabor'), 'true'); perform t.eh('loja fechada não recebe pedido', t.pede('maria', 'sabor', jsonb_build_object('modo','retirada','itens',jsonb_build_array(jsonb_build_object('pid',pa,'qtd',1)))), '%fechada%'); update public.lojas set fechada_ate = null where id = 'sabor'; end if; end loop;
  perform t.eh('2º ignorado bloqueia', (select bloqueada::text from public.lojas where id = 'sabor'), 'true'); perform t.eh('loja bloqueada some da busca de produtos', t.como(null, 'select count(*) from public.produtos where loja = ''sabor'''), '0');
  perform t.eh('dono não se autoriza', t.como('ana', 'select public.admin_loja(''sabor'', ''autorizar'')'), '%Só a administração%'); perform t.como('chefe', 'select public.admin_loja(''sabor'', ''autorizar'')'); perform t.eh('administração libera', (select bloqueada::text from public.lojas where id = 'sabor'), 'false');

  /* balcão sem internet */
  update public.produtos set estoque = 1 where id = pa::uuid; op := gen_random_uuid(); s := format('select public.vender(%L, ''sabor'', %L)', op, jsonb_build_object('offline', true, 'em', now() - interval '2 hours', 'pag', 'Pix', 'itens', jsonb_build_array(jsonb_build_object('pid', pa, 'qtd', 3, 'unit', 900))));
  perform t.eh('venda offline entra e avisa o que conferir', t.como('tiago', s), '%Estoque faltou: Pão. Preço diferente%'); perform t.eh('reenviar não vende de novo', t.como('tiago', s), '%repetida%'); perform t.eh('estoque fica negativo e visível', (select estoque::text from public.produtos where id = pa::uuid), '-2');
  perform t.eh('com internet o preço é o do cadastro', t.como('tiago', format('select public.vender(gen_random_uuid(), ''flor'', %L)', '{}')), '%não pode vender%'); perform t.eh('funcionário sem permissão não dá desconto', t.como('tiago', format('select public.vender(gen_random_uuid(), ''sabor'', %L)', jsonb_build_object('offline', true, 'em', now(), 'desconto', 100, 'itens', jsonb_build_array(jsonb_build_object('pid', pa, 'qtd', 1, 'unit', 900))))), '%desconto%');
  perform t.como('ana', format('select public.mudar_estoque(gen_random_uuid(), %L, 12)', pa)); v := t.como('ana', format('select versao from public.produtos where id = %L', pa)); perform t.eh('venda e estoque não contam como edição', v, '1');
  perform t.eh('edição com a versão certa', t.como('ana', format('select public.salvar_produto(gen_random_uuid(), ''sabor'', %L, 1)', jsonb_build_object('id', pa, 'preco', 1100))), '%"versao": 2%'); perform t.eh('edição velha vira conflito', t.como('ana', format('select public.salvar_produto(gen_random_uuid(), ''sabor'', %L, 1)', jsonb_build_object('id', pa, 'preco', 500))), '%"conflito": true%'); perform t.eh('conflito não perdeu nada', (select preco || '/' || nome || '/' || estoque from public.produtos where id = pa::uuid), '1100/Pão/10');

  /* sincronização, plano e arquivos */
  perform t.eh('puxar: loja B recebe só o que é dela', t.como('bia', 'select (select count(*) from jsonb_array_elements(x->''linhas''->''pedidos'') e where e->>''loja'' <> ''flor'') || ''/'' || jsonb_array_length(x->''linhas''->''lojas_privado'') || ''/'' || coalesce(x->''linhas''->''vendas'', ''[]'') from public.puxar() x'), '0/1/[]');
  perform t.eh('puxar: cliente não recebe dado de loja', t.como('maria', 'select (x->''linhas'' ? ''lojas_privado'')::text || (x->''linhas'' ? ''vendas'')::text || (x->''linhas'' ? ''corridas'')::text from public.puxar() x'), 'falsefalsefalse');
  perform t.eh('puxar: depois só o que mudou', t.como('maria', 'select x->''linhas'' from public.puxar(now() + interval ''1 minute'') x'), '{}');
  perform t.eh('cobrança começa desligada', (select cobranca_ligada::text from public.config), 'false'); update public.lojas_privado set apurado = privado.mes(now(), -1); perform t.como('pedro', 'select public.relogio()'); perform t.eh('desligada não gera fatura', (select count(*)::text from public.faturas), '0');
  perform t.eh('dono não liga a cobrança', t.como('ana', 'select public.ligar_cobranca(1, 1, true)'), '%Só a administração%'); perform t.como('chefe', 'select public.ligar_cobranca(3990, 5, true)'); perform t.eh('ligar não cobra o passado', (select (min(apurado) = privado.mes(now()))::text from public.lojas_privado), 'true');
  update public.lojas_privado set apurado = privado.mes(now(), -1), plano = 'porcentagem' where loja = 'flor'; update public.pedidos set concluido_em = privado.mes(now()) - interval '1 day' where loja = 'flor' and status = 'concluido'; perform t.como('pedro', 'select public.relogio()'); perform t.eh('fatura de 5% sobre R$ 80,00', (select valor || status from public.faturas where loja = 'flor'), '400%');
  perform t.eh('loja não quita a própria fatura', t.como('bia', format('select public.quitar_fatura(%L, ''Pix'')', (select id from public.faturas where loja = 'flor'))), '%Só o financeiro%'); perform t.eh('A não vê fatura da B', t.como('ana', 'select count(*) from public.faturas'), '0');
  perform t.eh('foto de produto reserva lugar público', t.como('ana', 'select public.reservar_arquivo(''produto'', ''image/webp'', 90000, ''sabor'')->>''chave'''), 'publico/lojas/sabor/produto/%.webp'); perform t.eh('documento fica privado', t.como('ana', 'select public.reservar_arquivo(''documento'', ''application/pdf'', 90000, ''sabor'')->>''chave'''), 'privado/lojas/sabor/%');
  perform t.eh('B não envia arquivo pela A', t.como('bia', 'select public.reservar_arquivo(''logo'', ''image/png'', 9000, ''sabor'')'), '%não pode enviar%'); perform t.eh('foto gigante não passa', t.como('ana', 'select public.reservar_arquivo(''logo'', ''image/png'', 9000000, ''sabor'')'), '%grande demais%'); perform t.eh('app não confirma arquivo sozinho', t.como('ana', 'select public.confirmar_arquivo(''x'', 1)'), 'ERRO: permission denied%');
  perform t.eh('cliente não lê endereço de outro', t.como('pedro', 'select count(*) from public.enderecos'), '0'); perform t.eh('cliente não grava endereço no nome de outro', t.como('pedro', 'insert into public.enderecos(usuario, nome, rua, lugar) values (''maria'',''x'',''y'',''sede'') returning 1'), 'ERRO: permission denied%');
  perform t.eh('avisos: cada um com os seus', t.como('pedro', 'select count(*) from public.avisos where usuario is distinct from ''pedro'''), '0');
  perform t.como('ana', 'select public.mudar_membro(''sabor'', ''tiago'', array[''vender''], false)'); perform t.eh('acesso retirado vale na hora', t.como('tiago', 'select count(*) from public.vendas'), '0');
  /* telas */
  perform t.eh('puxar: visitante só recebe o público', t.como(null, 'select (select string_agg(k, '','' order by k) from jsonb_object_keys(x->''linhas'') k) || (x ? ''papel'')::text from public.puxar() x'), '%lojas,produtos%false');
  perform t.eh('puxar: administração fora do alcance do cliente', t.como('maria', 'select coalesce(x->>''admin'', ''nada'') from public.puxar() x'), 'nada');
  op := gen_random_uuid(); perform t.como('maria', format('select public.gravar(gen_random_uuid(), ''enderecos'', %L)', jsonb_build_object('id', op, 'nome', 'Casa', 'rua', 'Rua 1', 'lugar', 'sede'))); perform t.como('maria', format('select public.gravar(gen_random_uuid(), ''enderecos'', %L)', jsonb_build_object('id', op, 'nome', 'Casa', 'rua', 'Rua 1', 'lugar', 'sede')));
  perform t.eh('endereço enviado 2 vezes fica 1', t.como('maria', 'select count(*) from public.enderecos'), '1'); perform t.eh('outro não muda o meu endereço', t.como('pedro', format('select public.gravar(gen_random_uuid(), ''enderecos'', %L)', jsonb_build_object('id', op, 'rua', 'Roubada'))), 'ERRO%'); perform t.eh('e nada mudou', (select rua from public.enderecos where id = op::uuid), 'Rua 1');
  perform t.eh('gravar respeita a loja', t.como('bia', 'select public.gravar(gen_random_uuid(), ''lojas'', ''{"id":"sabor","nome":"Hackeada"}'')'), '%não pode mudar%'); perform t.eh('gravar não alcança coluna travada', t.como('ana', 'select public.gravar(gen_random_uuid(), ''lojas'', ''{"id":"sabor","bloqueada":false}'')'), '%não pode mudar%'); perform t.eh('gravar não alcança outra tabela', t.como('ana', 'select public.gravar(gen_random_uuid(), ''equipe_vupt'', ''{"id":"ana"}'')'), '%desconhecido%');
  perform t.eh('gravar não aceita coluna inventada', t.como('ana', format('select public.gravar(gen_random_uuid(), ''grupos'', %L)', '{"id":"' || gr || '","nome) = (select 1);--":"x"}')), 'ERRO%');
  perform t.eh('entregador liga a folga', t.como('jose', format('select public.salvar_entregador(gen_random_uuid(), %L)', jsonb_build_object('id', e1, 'situacao', 'folga'))), '%true%'); perform t.eh('mas não muda o Pix do outro', t.como('jose', format('select public.salvar_entregador(gen_random_uuid(), %L)', jsonb_build_object('id', e2, 'pix', 'golpe'))), '%não pode mudar%');
  perform t.eh('só administração envia aviso', t.como('ana', 'select public.enviar_aviso(gen_random_uuid(), ''lojas'', ''x'', ''y'')'), '%Só a administração%'); perform t.eh('só administração muda preços', t.como('nando', 'select public.salvar_config(''{"pct":0}'')'), '%Só a administração%'); perform t.eh('administrador não é desligado por aqui', t.como('chefe', 'select public.admin_acesso(''chefe'', false)'), '%não pode ser mudado%');
  perform t.eh('toda tabela pública tem isolamento ligado', (select count(*)::text from pg_class c join pg_namespace x on x.oid = c.relnamespace where x.nspname in ('public','privado') and c.relkind = 'r' and not c.relrowsecurity), '0');
  perform t.eh('visitante só chama o que é público', (select string_agg(p.proname, ',' order by p.proname) from pg_proc p join pg_namespace x on x.oid = p.pronamespace where x.nspname = 'public' and has_function_privilege('anon', p.oid, 'execute')), 'avaliacoes,puxar');
  perform t.eh('toda função com poder extra tem caminho travado', (select count(*)::text from pg_proc p join pg_namespace x on x.oid = p.pronamespace where x.nspname in ('public','privado') and p.prosecdef and not coalesce(array_to_string(p.proconfig, ',') like '%search_path=%', false)), '0');
end $$;
\pset tuples_only on
select '✗ ' || nome || '  → ' || coalesce(veio, 'vazio') from t.r where not ok order by id;
select count(*) filter (where ok) || ' de ' || count(*) || ' passaram' from t.r;
