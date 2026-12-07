-- Row Level Security de todas as tabelas (seção 6 do CLAUDE.md).
--
-- Regras:
--   * dono/gestor: lê e altera tudo da própria escola;
--   * professor: lê a escola, as modalidades e os colegas; das turmas, só as em que é professor,
--     com os horários, matrículas, alunos e presenças delas; registra a chamada dessas turmas;
--   * responsável/aluno (portal): lê o próprio cadastro, os alunos vinculados, as matrículas,
--     as cobranças, as turmas e horários dessas matrículas e os avisos da escola e das turmas;
--   * anon: nenhum acesso (não há policy para ele).
-- Não há policies de DELETE: registros de negócio são arquivados (arquivado_em), nunca apagados.
-- O service_role e o usuário postgres (migrações, seed) ignoram o RLS.

-- ============================================================================================
-- Funções auxiliares
-- security definer: consultam as tabelas sem passar pelo RLS, o que evita recursão nas policies.
-- ============================================================================================

create or replace function public.eh_membro_da_escola(p_escola_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.membros_escola m
    where m.escola_id = p_escola_id
      and m.user_id = (select auth.uid())
      and m.arquivado_em is null
  );
$$;
--> statement-breakpoint
create or replace function public.papel_na_escola(p_escola_id uuid)
returns public.papel_membro
language sql
stable
security definer
set search_path = ''
as $$
  select m.papel
  from public.membros_escola m
  where m.escola_id = p_escola_id
    and m.user_id = (select auth.uid())
    and m.arquivado_em is null
  limit 1;
$$;
--> statement-breakpoint
create or replace function public.eh_gestor_da_escola(p_escola_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.papel_na_escola(p_escola_id) in ('dono', 'gestor'), false);
$$;
--> statement-breakpoint
create or replace function public.eh_professor_da_turma(p_turma_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.turmas t
    join public.membros_escola m on m.id = t.professor_id and m.escola_id = t.escola_id
    where t.id = p_turma_id
      and m.user_id = (select auth.uid())
      and m.arquivado_em is null
  );
$$;
--> statement-breakpoint
-- Aluno com matrícula não cancelada em alguma turma do professor logado.
create or replace function public.eh_aluno_do_professor(p_aluno_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.matriculas mt
    join public.turmas t on t.id = mt.turma_id
    join public.membros_escola m on m.id = t.professor_id and m.escola_id = t.escola_id
    where mt.aluno_id = p_aluno_id
      and mt.status <> 'cancelada'
      and mt.arquivado_em is null
      and m.user_id = (select auth.uid())
      and m.arquivado_em is null
  );
$$;
--> statement-breakpoint
-- Alunos acessíveis no portal: o próprio cadastro de aluno e os alunos de quem é responsável.
create or replace function public.alunos_do_usuario()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select a.id
  from public.alunos a
  where a.arquivado_em is null
    and (
      a.user_id = (select auth.uid())
      or a.responsavel_id in (
        select r.id
        from public.responsaveis r
        where r.user_id = (select auth.uid())
          and r.arquivado_em is null
      )
    );
$$;
--> statement-breakpoint
-- Turmas com matrícula ativa dos alunos acessíveis no portal.
create or replace function public.turmas_do_usuario()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select mt.turma_id
  from public.matriculas mt
  where mt.aluno_id in (select public.alunos_do_usuario())
    and mt.status = 'ativa'
    and mt.arquivado_em is null;
$$;
--> statement-breakpoint
-- Escolas às quais o usuário do portal está vinculado (como responsável ou aluno).
create or replace function public.escolas_do_usuario()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select a.escola_id
  from public.alunos a
  where a.id in (select public.alunos_do_usuario())
  union
  select r.escola_id
  from public.responsaveis r
  where r.user_id = (select auth.uid())
    and r.arquivado_em is null;
$$;
--> statement-breakpoint
do $$
declare
  funcao text;
begin
  foreach funcao in array array[
    'eh_membro_da_escola(uuid)', 'papel_na_escola(uuid)', 'eh_gestor_da_escola(uuid)',
    'eh_professor_da_turma(uuid)', 'eh_aluno_do_professor(uuid)', 'alunos_do_usuario()',
    'turmas_do_usuario()', 'escolas_do_usuario()'
  ] loop
    execute format('revoke execute on function public.%s from public, anon', funcao);
    execute format('grant execute on function public.%s to authenticated', funcao);
  end loop;
end;
$$;
--> statement-breakpoint

-- ============================================================================================
-- RLS ativado em todas as tabelas
-- ============================================================================================

alter table public.escolas enable row level security;
--> statement-breakpoint
alter table public.membros_escola enable row level security;
--> statement-breakpoint
alter table public.modalidades enable row level security;
--> statement-breakpoint
alter table public.niveis enable row level security;
--> statement-breakpoint
alter table public.turmas enable row level security;
--> statement-breakpoint
alter table public.horarios_turma enable row level security;
--> statement-breakpoint
alter table public.responsaveis enable row level security;
--> statement-breakpoint
alter table public.alunos enable row level security;
--> statement-breakpoint
alter table public.planos enable row level security;
--> statement-breakpoint
alter table public.matriculas enable row level security;
--> statement-breakpoint
alter table public.cobrancas enable row level security;
--> statement-breakpoint
alter table public.presencas enable row level security;
--> statement-breakpoint
alter table public.leads enable row level security;
--> statement-breakpoint
alter table public.avisos enable row level security;
--> statement-breakpoint

-- ============================================================================================
-- escolas
-- ============================================================================================

create policy escolas_select on public.escolas for select to authenticated
  using (public.eh_membro_da_escola(id) or id in (select public.escolas_do_usuario()));
--> statement-breakpoint
create policy escolas_update on public.escolas for update to authenticated
  using (public.eh_gestor_da_escola(id))
  with check (public.eh_gestor_da_escola(id));
--> statement-breakpoint

-- ============================================================================================
-- membros_escola: só o dono gerencia a equipe
-- ============================================================================================

create policy membros_escola_select on public.membros_escola for select to authenticated
  using (public.eh_membro_da_escola(escola_id));
--> statement-breakpoint
create policy membros_escola_insert on public.membros_escola for insert to authenticated
  with check (public.papel_na_escola(escola_id) = 'dono');
--> statement-breakpoint
create policy membros_escola_update on public.membros_escola for update to authenticated
  using (public.papel_na_escola(escola_id) = 'dono')
  with check (public.papel_na_escola(escola_id) = 'dono');
--> statement-breakpoint

-- ============================================================================================
-- modalidades e niveis: visíveis para membros e para o portal da escola
-- ============================================================================================

create policy modalidades_select on public.modalidades for select to authenticated
  using (
    public.eh_membro_da_escola(escola_id)
    or escola_id in (select public.escolas_do_usuario())
  );
--> statement-breakpoint
create policy modalidades_insert on public.modalidades for insert to authenticated
  with check (public.eh_gestor_da_escola(escola_id));
--> statement-breakpoint
create policy modalidades_update on public.modalidades for update to authenticated
  using (public.eh_gestor_da_escola(escola_id))
  with check (public.eh_gestor_da_escola(escola_id));
--> statement-breakpoint
create policy niveis_select on public.niveis for select to authenticated
  using (
    public.eh_membro_da_escola(escola_id)
    or escola_id in (select public.escolas_do_usuario())
  );
--> statement-breakpoint
create policy niveis_insert on public.niveis for insert to authenticated
  with check (public.eh_gestor_da_escola(escola_id));
--> statement-breakpoint
create policy niveis_update on public.niveis for update to authenticated
  using (public.eh_gestor_da_escola(escola_id))
  with check (public.eh_gestor_da_escola(escola_id));
--> statement-breakpoint

-- ============================================================================================
-- turmas e horarios_turma
-- ============================================================================================

create policy turmas_select on public.turmas for select to authenticated
  using (
    public.eh_gestor_da_escola(escola_id)
    or public.eh_professor_da_turma(id)
    or id in (select public.turmas_do_usuario())
  );
--> statement-breakpoint
create policy turmas_insert on public.turmas for insert to authenticated
  with check (public.eh_gestor_da_escola(escola_id));
--> statement-breakpoint
create policy turmas_update on public.turmas for update to authenticated
  using (public.eh_gestor_da_escola(escola_id))
  with check (public.eh_gestor_da_escola(escola_id));
--> statement-breakpoint
create policy horarios_turma_select on public.horarios_turma for select to authenticated
  using (
    public.eh_gestor_da_escola(escola_id)
    or public.eh_professor_da_turma(turma_id)
    or turma_id in (select public.turmas_do_usuario())
  );
--> statement-breakpoint
create policy horarios_turma_insert on public.horarios_turma for insert to authenticated
  with check (public.eh_gestor_da_escola(escola_id));
--> statement-breakpoint
create policy horarios_turma_update on public.horarios_turma for update to authenticated
  using (public.eh_gestor_da_escola(escola_id))
  with check (public.eh_gestor_da_escola(escola_id));
--> statement-breakpoint

-- ============================================================================================
-- responsaveis: professor não vê (CPF e contatos); no portal, só o próprio cadastro
-- ============================================================================================

create policy responsaveis_select on public.responsaveis for select to authenticated
  using (public.eh_gestor_da_escola(escola_id) or user_id = (select auth.uid()));
--> statement-breakpoint
create policy responsaveis_insert on public.responsaveis for insert to authenticated
  with check (public.eh_gestor_da_escola(escola_id));
--> statement-breakpoint
create policy responsaveis_update on public.responsaveis for update to authenticated
  using (public.eh_gestor_da_escola(escola_id))
  with check (public.eh_gestor_da_escola(escola_id));
--> statement-breakpoint

-- ============================================================================================
-- alunos
-- ============================================================================================

create policy alunos_select on public.alunos for select to authenticated
  using (
    public.eh_gestor_da_escola(escola_id)
    or public.eh_aluno_do_professor(id)
    or id in (select public.alunos_do_usuario())
  );
--> statement-breakpoint
create policy alunos_insert on public.alunos for insert to authenticated
  with check (public.eh_gestor_da_escola(escola_id));
--> statement-breakpoint
create policy alunos_update on public.alunos for update to authenticated
  using (public.eh_gestor_da_escola(escola_id))
  with check (public.eh_gestor_da_escola(escola_id));
--> statement-breakpoint

-- ============================================================================================
-- planos: só gestão
-- ============================================================================================

create policy planos_select on public.planos for select to authenticated
  using (public.eh_gestor_da_escola(escola_id));
--> statement-breakpoint
create policy planos_insert on public.planos for insert to authenticated
  with check (public.eh_gestor_da_escola(escola_id));
--> statement-breakpoint
create policy planos_update on public.planos for update to authenticated
  using (public.eh_gestor_da_escola(escola_id))
  with check (public.eh_gestor_da_escola(escola_id));
--> statement-breakpoint

-- ============================================================================================
-- matriculas
-- ============================================================================================

create policy matriculas_select on public.matriculas for select to authenticated
  using (
    public.eh_gestor_da_escola(escola_id)
    or public.eh_professor_da_turma(turma_id)
    or aluno_id in (select public.alunos_do_usuario())
  );
--> statement-breakpoint
create policy matriculas_insert on public.matriculas for insert to authenticated
  with check (public.eh_gestor_da_escola(escola_id));
--> statement-breakpoint
create policy matriculas_update on public.matriculas for update to authenticated
  using (public.eh_gestor_da_escola(escola_id))
  with check (public.eh_gestor_da_escola(escola_id));
--> statement-breakpoint

-- ============================================================================================
-- cobrancas: professor não vê
-- ============================================================================================

create policy cobrancas_select on public.cobrancas for select to authenticated
  using (
    public.eh_gestor_da_escola(escola_id)
    or aluno_id in (select public.alunos_do_usuario())
  );
--> statement-breakpoint
create policy cobrancas_insert on public.cobrancas for insert to authenticated
  with check (public.eh_gestor_da_escola(escola_id));
--> statement-breakpoint
create policy cobrancas_update on public.cobrancas for update to authenticated
  using (public.eh_gestor_da_escola(escola_id))
  with check (public.eh_gestor_da_escola(escola_id));
--> statement-breakpoint

-- ============================================================================================
-- presencas: o professor faz a chamada das próprias turmas, só para alunos matriculados nelas
-- ============================================================================================

create policy presencas_select on public.presencas for select to authenticated
  using (public.eh_gestor_da_escola(escola_id) or public.eh_professor_da_turma(turma_id));
--> statement-breakpoint
create policy presencas_insert on public.presencas for insert to authenticated
  with check (
    public.eh_gestor_da_escola(escola_id)
    or (
      public.eh_professor_da_turma(turma_id)
      and exists (
        select 1
        from public.matriculas mt
        where mt.turma_id = presencas.turma_id
          and mt.aluno_id = presencas.aluno_id
          and mt.status = 'ativa'
          and mt.arquivado_em is null
      )
    )
  );
--> statement-breakpoint
create policy presencas_update on public.presencas for update to authenticated
  using (public.eh_gestor_da_escola(escola_id) or public.eh_professor_da_turma(turma_id))
  with check (public.eh_gestor_da_escola(escola_id) or public.eh_professor_da_turma(turma_id));
--> statement-breakpoint

-- ============================================================================================
-- leads: só gestão (a captação pelo mini-site passa pelo servidor)
-- ============================================================================================

create policy leads_select on public.leads for select to authenticated
  using (public.eh_gestor_da_escola(escola_id));
--> statement-breakpoint
create policy leads_insert on public.leads for insert to authenticated
  with check (public.eh_gestor_da_escola(escola_id));
--> statement-breakpoint
create policy leads_update on public.leads for update to authenticated
  using (public.eh_gestor_da_escola(escola_id))
  with check (public.eh_gestor_da_escola(escola_id));
--> statement-breakpoint

-- ============================================================================================
-- avisos: turma_id nulo = aviso para a escola toda
-- ============================================================================================

create policy avisos_select on public.avisos for select to authenticated
  using (
    public.eh_gestor_da_escola(escola_id)
    or (
      public.eh_membro_da_escola(escola_id)
      and (turma_id is null or public.eh_professor_da_turma(turma_id))
    )
    or (
      escola_id in (select public.escolas_do_usuario())
      and (turma_id is null or turma_id in (select public.turmas_do_usuario()))
    )
  );
--> statement-breakpoint
create policy avisos_insert on public.avisos for insert to authenticated
  with check (public.eh_gestor_da_escola(escola_id));
--> statement-breakpoint
create policy avisos_update on public.avisos for update to authenticated
  using (public.eh_gestor_da_escola(escola_id))
  with check (public.eh_gestor_da_escola(escola_id));
