import { and, asc, count, eq, isNull, ne } from 'drizzle-orm';

import { matriculas, planos, turmas } from '@/db/schema';
import type { TxRls } from '@/db/rls';

export type TurmaParaMatricula = {
  id: string;
  nome: string;
  capacidade: number | null;
  /** Matrículas ativas ou pausadas (a vaga continua reservada durante a pausa). */
  ocupacao: number;
};

export type PlanoParaMatricula = {
  id: string;
  nome: string;
  valorCentavos: number;
  periodicidade: string;
};

export type OpcoesDeMatricula = { turmas: TurmaParaMatricula[]; planos: PlanoParaMatricula[] };

/** Turmas ativas (com ocupação) e planos da escola, para o formulário de matrícula. */
export async function obterOpcoesDeMatricula(
  tx: TxRls,
  escolaId: string,
): Promise<OpcoesDeMatricula> {
  const ocupacao = tx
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

  const listaTurmas = await tx
    .select({
      id: turmas.id,
      nome: turmas.nome,
      capacidade: turmas.capacidade,
      ocupacao: ocupacao.total,
    })
    .from(turmas)
    .leftJoin(ocupacao, eq(ocupacao.turmaId, turmas.id))
    .where(and(eq(turmas.escolaId, escolaId), eq(turmas.ativa, true), isNull(turmas.arquivadoEm)))
    .orderBy(asc(turmas.nome));

  const listaPlanos = await tx
    .select({
      id: planos.id,
      nome: planos.nome,
      valorCentavos: planos.valorCentavos,
      periodicidade: planos.periodicidade,
    })
    .from(planos)
    .where(and(eq(planos.escolaId, escolaId), isNull(planos.arquivadoEm)))
    .orderBy(asc(planos.valorCentavos));

  return {
    turmas: listaTurmas.map((t) => ({ ...t, ocupacao: Number(t.ocupacao ?? 0) })),
    planos: listaPlanos,
  };
}
