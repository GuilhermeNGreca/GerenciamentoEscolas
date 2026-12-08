import { and, asc, eq, inArray, isNull } from 'drizzle-orm';

import type { TxRls } from '@/db/rls';
import { modalidades, niveis, turmas } from '@/db/schema';

export type NivelDaModalidade = { id: string; nome: string };

export type ModalidadeDaEscola = {
  id: string;
  nome: string;
  descricao: string | null;
  /** Nomes das turmas ativas da modalidade. */
  turmasAtivas: string[];
  /** Em ordem, do primeiro ao último nível. */
  niveis: NivelDaModalidade[];
};

export async function listarModalidades(
  tx: TxRls,
  escolaId: string,
): Promise<ModalidadeDaEscola[]> {
  const lista = await tx
    .select({ id: modalidades.id, nome: modalidades.nome, descricao: modalidades.descricao })
    .from(modalidades)
    .where(and(eq(modalidades.escolaId, escolaId), isNull(modalidades.arquivadoEm)))
    .orderBy(asc(modalidades.nome));
  if (lista.length === 0) return [];
  const ids = lista.map((m) => m.id);

  const [listaDeNiveis, listaDeTurmas] = await Promise.all([
    tx
      .select({ id: niveis.id, nome: niveis.nome, modalidadeId: niveis.modalidadeId })
      .from(niveis)
      .where(
        and(
          eq(niveis.escolaId, escolaId),
          inArray(niveis.modalidadeId, ids),
          isNull(niveis.arquivadoEm),
        ),
      )
      .orderBy(asc(niveis.ordem), asc(niveis.nome)),
    tx
      .select({ nome: turmas.nome, modalidadeId: turmas.modalidadeId })
      .from(turmas)
      .where(
        and(
          eq(turmas.escolaId, escolaId),
          inArray(turmas.modalidadeId, ids),
          eq(turmas.ativa, true),
          isNull(turmas.arquivadoEm),
        ),
      )
      .orderBy(asc(turmas.nome)),
  ]);

  return lista.map((m) => ({
    ...m,
    turmasAtivas: listaDeTurmas.filter((t) => t.modalidadeId === m.id).map((t) => t.nome),
    niveis: listaDeNiveis
      .filter((n) => n.modalidadeId === m.id)
      .map(({ id, nome }) => ({ id, nome })),
  }));
}
