-- O Supabase concede por padrão todos os privilégios de tabela a anon e authenticated.
-- TRUNCATE ignora o RLS, então é removido. O anon (visitante sem login) não acessa nenhuma tabela:
-- o que for público (mini-site) passa pelo servidor.
revoke all on all tables in schema public from anon;
--> statement-breakpoint
revoke truncate, references, trigger on all tables in schema public from authenticated;
--> statement-breakpoint
alter default privileges for role postgres in schema public revoke all on tables from anon;
--> statement-breakpoint
alter default privileges for role postgres in schema public
  revoke truncate, references, trigger on tables from authenticated;
