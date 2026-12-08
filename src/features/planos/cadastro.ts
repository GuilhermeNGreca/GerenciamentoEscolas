import { and, eq, isNull } from 'drizzle-orm';

import type { TxRls } from '@/db/rls';
import { planos } from '@/db/schema';
import { ErroDeNegocio } from '@/lib/erros';

import { listarPlanos } from './queries';
import type { DadosPlano } from './schema';

const NAO_ENCONTRADO = 'Plano não encontrado.';

export async function criarPlano(tx: TxRls, escolaId: string, dados: DadosPlano): Promise<string> {
  const [plano] = await tx
    .insert(planos)
    .values({ escolaId, ...dados })
    .returning({ id: planos.id });
  return plano!.id;
}

/**
 * O novo valor vale para as próximas cobranças de todas as matrículas do plano; as já geradas não
 * mudam. A periodicidade define os meses cobrados, por isso não muda em plano com matrículas.
 */
export async function atualizarPlano(
  tx: TxRls,
  escolaId: string,
  planoId: string,
  dados: DadosPlano,
): Promise<void> {
  const atual = (await listarPlanos(tx, escolaId)).find((p) => p.id === planoId);
  if (!atual) throw new ErroDeNegocio(NAO_ENCONTRADO);
  const mudouACobranca =
    atual.periodicidade !== dados.periodicidade || atual.quantidadeAulas !== dados.quantidadeAulas;
  if (mudouACobranca && atual.matriculas > 0) {
    throw new ErroDeNegocio(
      'Este plano tem matrículas: a periodicidade e as aulas não podem mudar. Crie um plano novo.',
      'periodicidade',
    );
  }
  await tx
    .update(planos)
    .set(dados)
    .where(and(eq(planos.escolaId, escolaId), eq(planos.id, planoId)));
}

/** Sai das opções de matrícula; quem já está no plano continua sendo cobrado. */
export async function arquivarPlano(tx: TxRls, escolaId: string, planoId: string): Promise<void> {
  const arquivados = await tx
    .update(planos)
    .set({ arquivadoEm: new Date() })
    .where(and(eq(planos.escolaId, escolaId), eq(planos.id, planoId), isNull(planos.arquivadoEm)))
    .returning({ id: planos.id });
  if (arquivados.length === 0) throw new ErroDeNegocio(NAO_ENCONTRADO);
}
