import { and, asc, count, eq, inArray, isNull, ne } from 'drizzle-orm';

import { alunos, horariosTurma, matriculas, membrosEscola, modalidades, turmas } from '@/db/schema';
import type { TxRls } from '@/db/rls';

import type { OpcoesDaTurma, TurmaDetalhe, TurmaResumo } from './types';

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

// ── Painel ───────────────────────────────────────────────────────────────────

/** Matrículas ativas ou pausadas por turma (a vaga continua reservada durante a pausa). */
function ocupacaoPorTurma(tx: TxRls, escolaId: string) {
  return tx
    .select({ turmaId: matriculas.turmaId, total: count().as('total') })
    .from(matriculas)
    .where(
      and(
        eq(matriculas.escolaId, escolaId),
        ne(matriculas.status, 'cancelada'),
        isNull(matriculas.arquivadoEm),
      ),
    )
    .groupBy(matriculas.turmaId)
    .as('ocupacao');
}

async function horariosDasTurmas(tx: TxRls, escolaId: string, turmaIds: string[]) {
  if (turmaIds.length === 0) return [];
  return tx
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
}

function selecionarTurmas(tx: TxRls, escolaId: string) {
  const ocupacao = ocupacaoPorTurma(tx, escolaId);
  return tx
    .select({
      id: turmas.id,
      nome: turmas.nome,
      modalidadeId: turmas.modalidadeId,
      modalidade: modalidades.nome,
      professorId: turmas.professorId,
      professor: membrosEscola.nome,
      capacidade: turmas.capacidade,
      faixaEtariaMin: turmas.faixaEtariaMin,
      faixaEtariaMax: turmas.faixaEtariaMax,
      ativa: turmas.ativa,
      ocupacao: ocupacao.total,
    })
    .from(turmas)
    .innerJoin(modalidades, eq(modalidades.id, turmas.modalidadeId))
    .leftJoin(membrosEscola, eq(membrosEscola.id, turmas.professorId))
    .leftJoin(ocupacao, eq(ocupacao.turmaId, turmas.id))
    .$dynamic();
}

/**
 * Turmas do painel (ativas e inativas). O RLS limita o professor às turmas dele, então a mesma
 * consulta serve para a gestão e para o professor.
 */
export async function listarTurmasDoPainel(tx: TxRls, escolaId: string): Promise<TurmaResumo[]> {
  const linhas = await selecionarTurmas(tx, escolaId)
    .where(and(eq(turmas.escolaId, escolaId), isNull(turmas.arquivadoEm)))
    .orderBy(asc(turmas.nome));
  const horarios = await horariosDasTurmas(
    tx,
    escolaId,
    linhas.map((linha) => linha.id),
  );
  return linhas.map((linha) => ({
    id: linha.id,
    nome: linha.nome,
    modalidade: linha.modalidade,
    professor: linha.professor,
    capacidade: linha.capacidade,
    ocupacao: Number(linha.ocupacao ?? 0),
    ativa: linha.ativa,
    horarios: horarios
      .filter((horario) => horario.turmaId === linha.id)
      .map(({ diaSemana, horaInicio, horaFim }) => ({ diaSemana, horaInicio, horaFim })),
  }));
}

const ORDEM_STATUS = { ativa: 0, pausada: 1 } as const;

/** Ficha da turma com os alunos matriculados (sem dados financeiros: o professor também vê). */
export async function obterTurmaDetalhe(
  tx: TxRls,
  escolaId: string,
  turmaId: string,
): Promise<TurmaDetalhe | null> {
  const [linha] = await selecionarTurmas(tx, escolaId)
    .where(and(eq(turmas.escolaId, escolaId), eq(turmas.id, turmaId), isNull(turmas.arquivadoEm)))
    .limit(1);
  if (!linha) return null;

  const horarios = await horariosDasTurmas(tx, escolaId, [turmaId]);
  const matriculados = await tx
    .select({
      alunoId: alunos.id,
      nome: alunos.nome,
      dataNascimento: alunos.dataNascimento,
      observacoesSaude: alunos.observacoesSaude,
      status: matriculas.status,
    })
    .from(matriculas)
    .innerJoin(alunos, eq(alunos.id, matriculas.alunoId))
    .where(
      and(
        eq(matriculas.escolaId, escolaId),
        eq(matriculas.turmaId, turmaId),
        ne(matriculas.status, 'cancelada'),
        isNull(matriculas.arquivadoEm),
        isNull(alunos.arquivadoEm),
      ),
    )
    .orderBy(asc(alunos.nome));

  return {
    ...linha,
    ocupacao: Number(linha.ocupacao ?? 0),
    horarios: horarios.map(({ diaSemana, horaInicio, horaFim }) => ({
      diaSemana,
      horaInicio,
      horaFim,
    })),
    alunos: matriculados
      .flatMap(({ status, ...aluno }) =>
        status === 'cancelada' ? [] : [{ ...aluno, statusMatricula: status }],
      )
      .sort((a, b) => ORDEM_STATUS[a.statusMatricula] - ORDEM_STATUS[b.statusMatricula]),
  };
}

/** Modalidades, professores e horários das outras turmas (para o aviso de conflito). */
export async function obterOpcoesDaTurma(tx: TxRls, escolaId: string): Promise<OpcoesDaTurma> {
  const listaModalidades = await tx
    .select({ id: modalidades.id, nome: modalidades.nome })
    .from(modalidades)
    .where(and(eq(modalidades.escolaId, escolaId), isNull(modalidades.arquivadoEm)))
    .orderBy(asc(modalidades.nome));

  const professores = await tx
    .select({ id: membrosEscola.id, nome: membrosEscola.nome })
    .from(membrosEscola)
    .where(and(eq(membrosEscola.escolaId, escolaId), isNull(membrosEscola.arquivadoEm)))
    .orderBy(asc(membrosEscola.nome));

  const outras = await tx
    .select({
      turmaId: turmas.id,
      turmaNome: turmas.nome,
      professorId: turmas.professorId,
      diaSemana: horariosTurma.diaSemana,
      horaInicio: horariosTurma.horaInicio,
      horaFim: horariosTurma.horaFim,
    })
    .from(horariosTurma)
    .innerJoin(turmas, eq(turmas.id, horariosTurma.turmaId))
    .where(
      and(
        eq(horariosTurma.escolaId, escolaId),
        isNull(horariosTurma.arquivadoEm),
        eq(turmas.ativa, true),
        isNull(turmas.arquivadoEm),
      ),
    );

  return { modalidades: listaModalidades, professores, horariosDeOutrasTurmas: outras };
}
