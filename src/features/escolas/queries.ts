import { and, asc, isNull, sql } from 'drizzle-orm';

import { escolas } from '@/db/schema';
import type { TxRls } from '@/db/rls';

export type EscolaDoPortal = { id: string; nome: string };

/**
 * Escola do usuário do portal (via responsável ou aluno). Se houver mais de uma, usa a primeira
 * em ordem alfabética; a troca de escola no portal fica para quando houver esse caso de uso.
 */
export async function obterEscolaDoPortal(tx: TxRls): Promise<EscolaDoPortal | null> {
  const [escola] = await tx
    .select({ id: escolas.id, nome: escolas.nome })
    .from(escolas)
    .where(
      and(sql`${escolas.id} in (select public.escolas_do_usuario())`, isNull(escolas.arquivadoEm)),
    )
    .orderBy(asc(escolas.nome))
    .limit(1);
  return escola ?? null;
}
