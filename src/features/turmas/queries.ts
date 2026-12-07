import { and, asc, eq, inArray, isNull } from 'drizzle-orm';

import { alunos, horariosTurma, matriculas, modalidades, turmas } from '@/db/schema';
import type { TxRls } from '@/db/rls';

export type HorarioDaTurma = { diaSemana: number; horaInicio: string; horaFim: string };

export type TurmaDoPortal = {
  matriculaId: string;
  alunoNome: string;
  turmaNome: string;
  modalidade: string;
  horarios: HorarioDaTurma[];
};

/** Turmas e horários das matrículas ativas do usuário do portal (filtro por pessoa via RLS). */
export async function listarHorariosDoPortal(
  tx: TxRls,
  escolaId: string,
): Promise<TurmaDoPortal[]> {
  const linhas = await tx
    .select({
      matriculaId: matriculas.id,
      alunoNome: alunos.nome,
      turmaId: turmas.id,
      turmaNome: turmas.nome,
      modalidade: modalidades.nome,
    })
    .from(matriculas)
    .innerJoin(alunos, eq(alunos.id, matriculas.alunoId))
    .innerJoin(turmas, eq(turmas.id, matriculas.turmaId))
    .innerJoin(modalidades, eq(modalidades.id, turmas.modalidadeId))
    .where(
      and(
        eq(matriculas.escolaId, escolaId),
        eq(matriculas.status, 'ativa'),
        isNull(matriculas.arquivadoEm),
        isNull(alunos.arquivadoEm),
        isNull(turmas.arquivadoEm),
        eq(turmas.ativa, true),
      ),
    )
    .orderBy(asc(alunos.nome), asc(turmas.nome));

  const turmaIds = [...new Set(linhas.map((linha) => linha.turmaId))];
  const horarios =
    turmaIds.length === 0
      ? []
      : await tx
          .select({
            turmaId: horariosTurma.turmaId,
            diaSemana: horariosTurma.diaSemana,
            horaInicio: horariosTurma.horaInicio,
            horaFim: horariosTurma.horaFim,
          })
          .from(horariosTurma)
          .where(
            and(
              eq(horariosTurma.escolaId, escolaId),
              inArray(horariosTurma.turmaId, turmaIds),
              isNull(horariosTurma.arquivadoEm),
            ),
          )
          .orderBy(asc(horariosTurma.diaSemana), asc(horariosTurma.horaInicio));

  return linhas.map(({ turmaId, ...linha }) => ({
    ...linha,
    horarios: horarios
      .filter((horario) => horario.turmaId === turmaId)
      .map(({ diaSemana, horaInicio, horaFim }) => ({ diaSemana, horaInicio, horaFim })),
  }));
}
