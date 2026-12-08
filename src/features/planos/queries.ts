import { and, asc, count, eq, isNull, ne } from 'drizzle-orm';

import type { TxRls } from '@/db/rls';
import { matriculas, planos } from '@/db/schema';

import type { Periodicidade } from './schema';

export type PlanoDaEscola = {
  id: string;
  nome: string;
  valorCentavos: number;
  periodicidade: Periodicidade;
  quantidadeAulas: number | null;
  /** Matrículas ativas ou pausadas no plano (as que recebem as próximas cobranças). */
  matriculas: number;
};

export async function listarPlanos(tx: TxRls, escolaId: string): Promise<PlanoDaEscola[]> {
  return tx
    .select({
      id: planos.id,
      nome: planos.nome,
      valorCentavos: planos.valorCentavos,
      periodicidade: planos.periodicidade,
      quantidadeAulas: planos.quantidadeAulas,
      matriculas: count(matriculas.id),
    })
    .from(planos)
    .leftJoin(
      matriculas,
      and(
        eq(matriculas.planoId, planos.id),
        eq(matriculas.escolaId, planos.escolaId),
        ne(matriculas.status, 'cancelada'),
        isNull(matriculas.arquivadoEm),
      ),
    )
    .where(and(eq(planos.escolaId, escolaId), isNull(planos.arquivadoEm)))
    .groupBy(planos.id)
    .orderBy(asc(planos.valorCentavos), asc(planos.nome));
}
