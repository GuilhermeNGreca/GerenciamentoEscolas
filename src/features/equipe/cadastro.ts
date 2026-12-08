import { and, eq } from 'drizzle-orm';

import type { TxRls } from '@/db/rls';
import { membrosEscola } from '@/db/schema';
import type { GarantirContaDoPainel } from '@/lib/auth/contasPainel';
import { ErroDeNegocio } from '@/lib/erros';

import { listarEquipe } from './queries';
import type { DadosNovoMembro, PapelDaEquipe } from './schema';

/**
 * Inclui a pessoa na equipe, criando a conta de login se preciso. Quem já foi desativado volta
 * com o nome e o papel informados. O RLS só deixa o dono fazer isso.
 */
export async function adicionarMembro(
  tx: TxRls,
  escolaId: string,
  dados: DadosNovoMembro,
  garantirConta: GarantirContaDoPainel,
): Promise<void> {
  const userId = await garantirConta(dados.email);
  const [existente] = await tx
    .select({ id: membrosEscola.id, arquivadoEm: membrosEscola.arquivadoEm })
    .from(membrosEscola)
    .where(and(eq(membrosEscola.escolaId, escolaId), eq(membrosEscola.userId, userId)));
  if (existente && !existente.arquivadoEm) {
    throw new ErroDeNegocio('Esta pessoa já faz parte da equipe.', 'email');
  }
  if (existente) {
    await tx
      .update(membrosEscola)
      .set({ nome: dados.nome, papel: dados.papel, arquivadoEm: null })
      .where(and(eq(membrosEscola.escolaId, escolaId), eq(membrosEscola.id, existente.id)));
    return;
  }
  await tx.insert(membrosEscola).values({ escolaId, userId, nome: dados.nome, papel: dados.papel });
}

/** Membro ativo que o dono pode alterar: nunca ele mesmo nem o dono. */
async function membroAlteravel(
  tx: TxRls,
  escolaId: string,
  autorMembroId: string,
  membroId: string,
) {
  const membro = (await listarEquipe(tx, escolaId)).find((m) => m.id === membroId);
  if (!membro) throw new ErroDeNegocio('Pessoa não encontrada.');
  if (membro.id === autorMembroId) {
    throw new ErroDeNegocio('Você não pode alterar o seu próprio acesso.');
  }
  if (membro.papel === 'dono') throw new ErroDeNegocio('O acesso do dono não pode ser alterado.');
  return membro;
}

export async function alterarPapel(
  tx: TxRls,
  escolaId: string,
  autorMembroId: string,
  membroId: string,
  papel: PapelDaEquipe,
): Promise<void> {
  await membroAlteravel(tx, escolaId, autorMembroId, membroId);
  await tx
    .update(membrosEscola)
    .set({ papel })
    .where(and(eq(membrosEscola.escolaId, escolaId), eq(membrosEscola.id, membroId)));
}

/** Tira o acesso ao painel. Professor com turmas ativas precisa ser trocado nelas antes. */
export async function desativarMembro(
  tx: TxRls,
  escolaId: string,
  autorMembroId: string,
  membroId: string,
): Promise<void> {
  const membro = await membroAlteravel(tx, escolaId, autorMembroId, membroId);
  if (membro.turmas.length > 0) {
    throw new ErroDeNegocio(`Troque antes o professor destas turmas: ${membro.turmas.join(', ')}.`);
  }
  await tx
    .update(membrosEscola)
    .set({ arquivadoEm: new Date() })
    .where(and(eq(membrosEscola.escolaId, escolaId), eq(membrosEscola.id, membroId)));
}
