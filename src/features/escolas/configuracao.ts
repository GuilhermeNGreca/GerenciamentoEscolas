import { and, eq, isNull } from 'drizzle-orm';

import type { TxRls } from '@/db/rls';
import { escolas } from '@/db/schema';
import { ErroDeNegocio } from '@/lib/erros';

import type { DadosEscola } from './schema';

export type DadosDaEscola = {
  nome: string;
  slug: string;
  telefone: string | null;
  cidade: string | null;
  uf: string | null;
};

export async function obterDadosDaEscola(
  tx: TxRls,
  escolaId: string,
): Promise<DadosDaEscola | null> {
  const [escola] = await tx
    .select({
      nome: escolas.nome,
      slug: escolas.slug,
      telefone: escolas.telefone,
      cidade: escolas.cidade,
      uf: escolas.uf,
    })
    .from(escolas)
    .where(and(eq(escolas.id, escolaId), isNull(escolas.arquivadoEm)));
  return escola ?? null;
}

/** O RLS só deixa a gestão (dono e gestor) alterar a escola. */
export async function atualizarDadosDaEscola(
  tx: TxRls,
  escolaId: string,
  dados: DadosEscola,
): Promise<void> {
  const alteradas = await tx
    .update(escolas)
    .set(dados)
    .where(and(eq(escolas.id, escolaId), isNull(escolas.arquivadoEm)))
    .returning({ id: escolas.id });
  if (alteradas.length === 0) throw new ErroDeNegocio('Escola não encontrada.');
}
