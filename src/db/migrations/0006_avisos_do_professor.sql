-- Professor publica avisos só para as turmas dele (nunca para a escola toda) e só edita ou
-- remove (arquiva) os avisos que ele mesmo publicou. Dono e gestor continuam com acesso total.
create or replace function public.eh_proprio_membro(p_membro_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.membros_escola m
    where m.id = p_membro_id
      and m.user_id = (select auth.uid())
      and m.arquivado_em is null
  );
$$;
--> statement-breakpoint
revoke execute on function public.eh_proprio_membro(uuid) from public, anon;
--> statement-breakpoint
grant execute on function public.eh_proprio_membro(uuid) to authenticated;
--> statement-breakpoint
drop policy avisos_insert on public.avisos;
--> statement-breakpoint
drop policy avisos_update on public.avisos;
--> statement-breakpoint
create policy avisos_insert on public.avisos for insert to authenticated
  with check (
    public.eh_gestor_da_escola(escola_id)
    or (
      turma_id is not null
      and public.eh_professor_da_turma(turma_id)
      and public.eh_proprio_membro(enviado_por)
    )
  );
--> statement-breakpoint
create policy avisos_update on public.avisos for update to authenticated
  using (
    public.eh_gestor_da_escola(escola_id)
    or (
      turma_id is not null
      and public.eh_professor_da_turma(turma_id)
      and public.eh_proprio_membro(enviado_por)
    )
  )
  with check (
    public.eh_gestor_da_escola(escola_id)
    or (
      turma_id is not null
      and public.eh_professor_da_turma(turma_id)
      and public.eh_proprio_membro(enviado_por)
    )
  );
