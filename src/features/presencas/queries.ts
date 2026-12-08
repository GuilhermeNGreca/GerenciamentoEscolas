import { and, count, desc, eq, gte, inArray, isNull, max, sql } from 'drizzle-orm';

import { membrosEscola, presencas, turmas } from '@/db/schema';
import type { TxRls } from '@/db/rls';
import { listarTurmasDoPainel, obterTurmaDetalhe } from '@/features/turmas/queries';

import { calcularFrequencia, diaDaSemana, type Frequencia } from './regras';

export type AlunoDaChamada = {
  alunoId: string;
  nome: string;
  observacoesSaude: string | null;
  /** null: ainda sem registro nesse dia. */
  presente: boolean | null;
};

export type Chamada = {
  turma: { id: string; nome: string; ativa: boolean; diasDeAula: number[] };
  data: string;
  alunos: AlunoDaChamada[];
  /** Quem registrou por último e quando (ISO), se a chamada já foi feita. */
  registro: { por: string | null; em: string } | null;
};

/**
 * A chamada de uma turma num dia: os alunos com matrícula ativa e o que já foi registrado.
 * O RLS devolve null para professor de outra turma.
 */
export async function obterChamada(
  tx: TxRls,
  escolaId: string,
  turmaId: string,
  data: string,
): Promise<Chamada | null> {
  const turma = await obterTurmaDetalhe(tx, escolaId, turmaId);
  if (!turma) return null;

  const registros = await tx
    .select({
      alunoId: presencas.alunoId,
      presente: presencas.presente,
      atualizadoEm: presencas.atualizadoEm,
      por: membrosEscola.nome,
    })
    .from(presencas)
    .leftJoin(membrosEscola, eq(membrosEscola.id, presencas.registradoPor))
    .where(
      and(
        eq(presencas.escolaId, escolaId),
        eq(presencas.turmaId, turmaId),
        eq(presencas.data, data),
        isNull(presencas.arquivadoEm),
      ),
    )
    .orderBy(desc(presencas.atualizadoEm));

  const porAluno = new Map(registros.map((r) => [r.alunoId, r.presente]));
  const ultimo = registros[0];

  return {
    turma: {
      id: turma.id,
      nome: turma.nome,
      ativa: turma.ativa,
      diasDeAula: [...new Set(turma.horarios.map((h) => h.diaSemana))],
    },
    data,
    alunos: turma.alunos
      .filter((aluno) => aluno.statusMatricula === 'ativa')
      .map((aluno) => ({
        alunoId: aluno.alunoId,
        nome: aluno.nome,
        observacoesSaude: aluno.observacoesSaude,
        presente: porAluno.get(aluno.alunoId) ?? null,
      })),
    registro: ultimo ? { por: ultimo.por, em: ultimo.atualizadoEm.toISOString() } : null,
  };
}

export type ResumoDaChamada = { data: string; presentes: number; total: number };

/** Últimas chamadas feitas na turma, da mais recente para a mais antiga. */
export async function listarUltimasChamadas(
  tx: TxRls,
  escolaId: string,
  turmaId: string,
  limite = 5,
): Promise<ResumoDaChamada[]> {
  const linhas = await tx
    .select({
      data: presencas.data,
      total: count(),
      presentes: sql<number>`count(*) filter (where ${presencas.presente})`.mapWith(Number),
    })
    .from(presencas)
    .where(
      and(
        eq(presencas.escolaId, escolaId),
        eq(presencas.turmaId, turmaId),
        isNull(presencas.arquivadoEm),
      ),
    )
    .groupBy(presencas.data)
    .orderBy(desc(presencas.data))
    .limit(limite);
  return linhas;
}

/** Frequência de cada aluno da turma desde a data (inclusive). */
export async function frequenciasDaTurma(
  tx: TxRls,
  escolaId: string,
  turmaId: string,
  desde: string,
): Promise<Record<string, Frequencia>> {
  const registros = await tx
    .select({ alunoId: presencas.alunoId, presente: presencas.presente })
    .from(presencas)
    .where(
      and(
        eq(presencas.escolaId, escolaId),
        eq(presencas.turmaId, turmaId),
        gte(presencas.data, desde),
        isNull(presencas.arquivadoEm),
      ),
    );
  const porAluno = new Map<string, { presente: boolean }[]>();
  for (const r of registros) {
    porAluno.set(r.alunoId, [...(porAluno.get(r.alunoId) ?? []), r]);
  }
  return Object.fromEntries(
    [...porAluno].map(([alunoId, lista]) => [alunoId, calcularFrequencia(lista)]),
  );
}

export type FrequenciaNaTurma = Frequencia & { turmaId: string; turma: string };

/** Frequência do aluno em cada turma desde a data (inclusive). */
export async function frequenciasDoAluno(
  tx: TxRls,
  escolaId: string,
  alunoId: string,
  desde: string,
): Promise<FrequenciaNaTurma[]> {
  const registros = await tx
    .select({ turmaId: presencas.turmaId, turma: turmas.nome, presente: presencas.presente })
    .from(presencas)
    .innerJoin(turmas, eq(turmas.id, presencas.turmaId))
    .where(
      and(
        eq(presencas.escolaId, escolaId),
        eq(presencas.alunoId, alunoId),
        gte(presencas.data, desde),
        isNull(presencas.arquivadoEm),
      ),
    );
  const porTurma = new Map<string, { turma: string; lista: { presente: boolean }[] }>();
  for (const r of registros) {
    const grupo = porTurma.get(r.turmaId) ?? { turma: r.turma, lista: [] };
    grupo.lista.push(r);
    porTurma.set(r.turmaId, grupo);
  }
  return [...porTurma]
    .map(([turmaId, { turma, lista }]) => ({ turmaId, turma, ...calcularFrequencia(lista) }))
    .sort((a, b) => a.turma.localeCompare(b.turma));
}

export type AulaDeHoje = {
  turmaId: string;
  turma: string;
  horaInicio: string;
  horaFim: string;
  /** null: chamada ainda não feita. */
  chamada: { presentes: number; total: number } | null;
};

/** Aulas do dia nas turmas ativas visíveis (o professor vê só as dele, pelo RLS). */
export async function listarAulasDoDia(
  tx: TxRls,
  escolaId: string,
  hoje: string,
): Promise<AulaDeHoje[]> {
  const dia = diaDaSemana(hoje);
  const aulas = (await listarTurmasDoPainel(tx, escolaId))
    .filter((turma) => turma.ativa)
    .flatMap((turma) =>
      turma.horarios
        .filter((h) => h.diaSemana === dia)
        .map((h) => ({ turmaId: turma.id, turma: turma.nome, ...h })),
    );
  if (aulas.length === 0) return [];

  const feitas = await tx
    .select({
      turmaId: presencas.turmaId,
      total: count(),
      presentes: sql<number>`count(*) filter (where ${presencas.presente})`.mapWith(Number),
      ultima: max(presencas.atualizadoEm),
    })
    .from(presencas)
    .where(
      and(
        eq(presencas.escolaId, escolaId),
        eq(presencas.data, hoje),
        inArray(
          presencas.turmaId,
          aulas.map((a) => a.turmaId),
        ),
        isNull(presencas.arquivadoEm),
      ),
    )
    .groupBy(presencas.turmaId);
  const porTurma = new Map(feitas.map((f) => [f.turmaId, f]));

  return aulas
    .map(({ diaSemana: _dia, ...aula }) => {
      const feita = porTurma.get(aula.turmaId);
      return {
        ...aula,
        chamada: feita ? { presentes: feita.presentes, total: feita.total } : null,
      };
    })
    .sort((a, b) => a.horaInicio.localeCompare(b.horaInicio));
}
