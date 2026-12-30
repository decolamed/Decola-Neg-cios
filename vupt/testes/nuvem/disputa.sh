# Duas pessoas ao mesmo tempo. Usa o banco já preenchido por isolamento.sql.
set -e; Q() { psql -qAt -d vupt_teste -c "$1"; }
P=$(Q "select id from public.produtos where nome='Pão'"); Q "update public.produtos set estoque=1 where id='$P'; update public.lojas set aberta=true,fechada_ate=null,bloqueada=false where id='sabor'" >/dev/null
pede() { Q "begin; select set_config('teste.uid','$1',true); set local role authenticated; select public.criar_pedido('$2', '{\"loja\":\"sabor\",\"nome\":\"X\",\"fone\":\"7\",\"modo\":\"retirada\",\"itens\":[{\"pid\":\"$P\",\"qtd\":1}]}')->>'ok'; reset role; select pg_sleep(0.3); commit" 2>&1 | grep -E '^true|ERROR' ; }
a=$(mktemp); for i in 1 2 3 4 5 6; do pede $([ $((i%2)) = 0 ] && echo maria || echo pedro) $(cat /proc/sys/kernel/random/uuid) >>$a & done; wait
echo "6 pedidos pelo último pão: $(grep -c '^true' $a) entrou, $(grep -c 'Só restam 0' $a) recusados, estoque $(Q "select estoque from public.produtos where id='$P'")"
Q "update public.produtos set estoque=9 where id='$P'" >/dev/null; O=$(cat /proc/sys/kernel/random/uuid); A0=$(Q "select count(*) from public.pedidos"); for i in 1 2 3 4; do pede maria $O >/dev/null & done; wait
echo "mesmo pedido enviado 4 vezes ao mesmo tempo: $(( $(Q "select count(*) from public.pedidos") - A0 )) criado, estoque $(Q "select estoque from public.produtos where id='$P'")"
