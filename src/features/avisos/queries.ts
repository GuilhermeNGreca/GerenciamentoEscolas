import { and, desc, eq, isNull, or, type SQL } from 'drizzle-orm';

import { avisos, membrosEscola, turmas } from '@/db/schema';
import type { TxRls } from '@/db/rls';

export type Aviso = {
  id: string;
  titulo: string;
  mensagem: string;
  turmaId: string | null;
  /** Nome da turma; null = escola toda. */
  turma: string | null;
  /** Nome de quem publicou (no portal, o RLS esconde os membros e fica null). */
  autor: string | null;
  autorMembroId: string | null;
  /** ISO (UTC) */
  publicadoEm: string;
  editado: boolean;
};

// Diferença mínima entre criado_em e atualizado_em para mostrar "editado".
const MARGEM_EDICAO_MS = 5000;

async function selecionarAvisos(
  tx: TxRls,
  escolaId: string,
  filtro?: SQL,
  limite = 100,
): Promise<Aviso[]> {
  const linhas = await tx
    .select({
      id: avisos.id,
      titulo: avisos.titulo,
      mensagem: avisos.mensagem,
      turmaId: avisos.turmaId,
      turma: turmas.nome,
      autor: membrosEscola.nome,
      autorMembroId: avisos.enviadoPor,
      criadoEm: avisos.criadoEm,
      atualizadoEm: avisos.atualizadoEm,
    })
    .from(avisos)
    .leftJoin(turmas, eq(turmas.id, avisos.turmaId))
    .leftJoin(membrosEscola, eq(membrosEscola.id, avisos.enviadoPor))
    .where(and(eq(avisos.escolaId, escolaId), isNull(avisos.arquivadoEm), filtro))
    .orderBy(desc(avisos.criadoEm))
    .limit(limite);

  return linhas.map(({ criadoEm, atualizadoEm, ...linha }) => ({
    ...linha,
    publicadoEm: criadoEm.toISOString(),
    editado: atualizadoEm.getTime() - criadoEm.getTime() > MARGEM_EDICAO_MS,
  }));
}

/**
 * Avisos visíveis para quem está logado. O RLS decide: a gestão vê todos; o professor, os gerais
 * e os das turmas dele; o responsável ou aluno, os gerais e os das turmas em que há matrícula.
 */
export function listarAvisos(tx: TxRls, escolaId: string, limite?: number): Promise<Aviso[]> {
  return selecionarAvisos(tx, escolaId, undefined, limite);
}

/** Avisos da turma e os da escola toda (ficha da turma). */
export function listarAvisosDaTurma(tx: TxRls, escolaId: string, turmaId: string) {
  return selecionarAvisos(
    tx,
    escolaId,
    or(eq(avisos.turmaId, turmaId), isNull(avisos.turmaId)),
    20,
  );
}

/** Opções do campo "Para": a gestão vê todas as turmas ativas; o professor, só as dele (RLS). */
export async function listarDestinos(tx: TxRls, escolaId: string) {
  return tx
    .select({ id: turmas.id, nome: turmas.nome })
    .from(turmas)
    .where(and(eq(turmas.escolaId, escolaId), eq(turmas.ativa, true), isNull(turmas.arquivadoEm)))
    .orderBy(turmas.nome);
}
