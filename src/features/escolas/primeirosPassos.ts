import { and, count, eq, isNull, ne } from 'drizzle-orm';

import type { TxRls } from '@/db/rls';
import { alunos, leads, membrosEscola, turmas } from '@/db/schema';

export type PrimeirosPassos = {
  turma: boolean;
  aluno: boolean;
  equipe: boolean;
  /** Chegou o primeiro pedido de aula pelo mini-site (sinal de que o link foi divulgado). */
  miniSite: boolean;
};

export async function obterPrimeirosPassos(tx: TxRls, escolaId: string): Promise<PrimeirosPassos> {
  const contar = async (consulta: Promise<{ total: number }[]>) =>
    ((await consulta)[0]?.total ?? 0) > 0;
  const [turma, aluno, equipe, miniSite] = await Promise.all([
    contar(
      tx
        .select({ total: count() })
        .from(turmas)
        .where(and(eq(turmas.escolaId, escolaId), isNull(turmas.arquivadoEm))),
    ),
    contar(
      tx
        .select({ total: count() })
        .from(alunos)
        .where(and(eq(alunos.escolaId, escolaId), isNull(alunos.arquivadoEm))),
    ),
    contar(
      tx
        .select({ total: count() })
        .from(membrosEscola)
        .where(and(eq(membrosEscola.escolaId, escolaId), ne(membrosEscola.papel, 'dono'))),
    ),
    contar(
      tx
        .select({ total: count() })
        .from(leads)
        .where(and(eq(leads.escolaId, escolaId), eq(leads.origem, 'Mini-site'))),
    ),
  ]);
  return { turma, aluno, equipe, miniSite };
}
