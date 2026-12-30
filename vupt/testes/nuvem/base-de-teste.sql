-- Imita, só para teste, o que o Amplify já entrega pronto: papéis e a parte de login. Nunca vai para migrations/.
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create schema auth; create table auth."user" (id text primary key, email text not null unique, name text not null default '');
create function auth.uid() returns text language sql stable as $$ select nullif(current_setting('teste.uid', true), '') $$;
grant usage on schema auth, public to anon, authenticated, service_role; grant execute on function auth.uid() to anon, authenticated, service_role;
