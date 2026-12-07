-- Mantém atualizado_em em todas as tabelas, inclusive em alterações feitas fora do Drizzle.
create or replace function public.definir_atualizado_em()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.atualizado_em := now();
  return new;
end;
$$;
--> statement-breakpoint
do $$
declare
  tabela text;
begin
  foreach tabela in array array[
    'escolas', 'membros_escola', 'modalidades', 'niveis', 'turmas', 'horarios_turma',
    'responsaveis', 'alunos', 'planos', 'matriculas', 'cobrancas', 'presencas', 'leads', 'avisos'
  ] loop
    execute format(
      'create trigger definir_atualizado_em before update on public.%I '
      'for each row execute function public.definir_atualizado_em()',
      tabela
    );
  end loop;
end;
$$;
