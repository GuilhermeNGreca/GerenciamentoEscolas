import { and, asc, eq, isNull, sql } from 'drizzle-orm';

import type { TxRls } from '@/db/rls';
import { membrosEscola, turmas } from '@/db/schema';
import type { PapelMembro } from '@/lib/auth/sessao';

export type MembroDaEquipe = {
  id: string;
  userId: string;
  nome: string;
  papel: PapelMembro;
  /** Turmas ativas em que é o professor. */
  turmas: string[];
};

/** Membros ativos: o dono primeiro, depois em ordem alfabética. */
export async function listarEquipe(tx: TxRls, escolaId: string): Promise<MembroDaEquipe[]> {
  const [membros, listaDeTurmas] = await Promise.all([
    tx
      .select({
        id: membrosEscola.id,
        userId: membrosEscola.userId,
        nome: membrosEscola.nome,
        papel: membrosEscola.papel,
      })
      .from(membrosEscola)
      .where(and(eq(membrosEscola.escolaId, escolaId), isNull(membrosEscola.arquivadoEm)))
      .orderBy(sql`${membrosEscola.papel} <> 'dono'`, asc(membrosEscola.nome)),
    tx
      .select({ nome: turmas.nome, professorId: turmas.professorId })
      .from(turmas)
      .where(and(eq(turmas.escolaId, escolaId), eq(turmas.ativa, true), isNull(turmas.arquivadoEm)))
      .orderBy(asc(turmas.nome)),
  ]);
  return membros.map((m) => ({
    ...m,
    turmas: listaDeTurmas.filter((t) => t.professorId === m.id).map((t) => t.nome),
  }));
}
