import { and, eq, isNull } from 'drizzle-orm';

import { avisos, turmas } from '@/db/schema';
import type { TxRls } from '@/db/rls';
import { ErroDeNegocio } from '@/lib/erros';

import type { DadosAviso } from './schema';

type Autor = { membroId: string; papel: 'dono' | 'gestor' | 'professor' };

/** Professor só publica para turma dele; a busca pela turma passa pelo RLS. */
async function validarDestino(tx: TxRls, escolaId: string, autor: Autor, turmaId: string | null) {
  if (turmaId === null) {
    if (autor.papel === 'professor') {
      throw new ErroDeNegocio('Escolha uma das suas turmas.', 'destino');
    }
    return;
  }
  const [turma] = await tx
    .select({ id: turmas.id })
    .from(turmas)
    .where(
      and(
        eq(turmas.escolaId, escolaId),
        eq(turmas.id, turmaId),
        eq(turmas.ativa, true),
        isNull(turmas.arquivadoEm),
      ),
    )
    .limit(1);
  if (!turma) throw new ErroDeNegocio('Turma não encontrada.', 'destino');
}

export async function criarAviso(
  tx: TxRls,
  escolaId: string,
  autor: Autor,
  dados: DadosAviso,
): Promise<string> {
  await validarDestino(tx, escolaId, autor, dados.turmaId);
  const [criado] = await tx
    .insert(avisos)
    .values({ escolaId, ...dados, enviadoPor: autor.membroId })
    .returning({ id: avisos.id });
  return criado!.id;
}

/** O RLS só deixa o professor alterar os próprios avisos; os demais viram "não encontrado". */
async function alterar(
  tx: TxRls,
  escolaId: string,
  avisoId: string,
  valores: Partial<typeof avisos.$inferInsert>,
) {
  const alterados = await tx
    .update(avisos)
    .set(valores)
    .where(and(eq(avisos.escolaId, escolaId), eq(avisos.id, avisoId), isNull(avisos.arquivadoEm)))
    .returning({ id: avisos.id });
  if (alterados.length === 0) throw new ErroDeNegocio('Aviso não encontrado.');
}

export async function atualizarAviso(
  tx: TxRls,
  escolaId: string,
  autor: Autor,
  avisoId: string,
  dados: DadosAviso,
): Promise<void> {
  await validarDestino(tx, escolaId, autor, dados.turmaId);
  await alterar(tx, escolaId, avisoId, dados);
}

/** Remover = arquivar: some do painel e do portal, mas fica no banco. */
export function removerAviso(tx: TxRls, escolaId: string, avisoId: string) {
  return alterar(tx, escolaId, avisoId, { arquivadoEm: new Date() });
}
