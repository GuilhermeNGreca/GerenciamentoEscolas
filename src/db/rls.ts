import { sql } from 'drizzle-orm';

import { db, type Db } from './client';

/** Transação do Drizzle rodando como o usuário logado (papel `authenticated`, sujeita ao RLS). */
export type TxRls = Parameters<Parameters<Db['transaction']>[0]>[0];

/**
 * Executa consultas com as permissões do usuário, como o Supabase faz no PostgREST:
 * `set local role authenticated` + os claims do JWT em `request.jwt.claims` (lidos por auth.uid()).
 *
 * A DATABASE_URL conecta como `postgres`, que IGNORA o RLS. Por isso as telas nunca devem
 * consultar com `db` direto: sempre por aqui. O `userId` precisa vir de um JWT já verificado
 * (getClaims), nunca de dados enviados pelo navegador.
 */
export async function executarComRls<T>(
  userId: string,
  consulta: (tx: TxRls) => Promise<T>,
): Promise<T> {
  const claims = JSON.stringify({ sub: userId, role: 'authenticated' });
  return db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('request.jwt.claims', ${claims}, true)`);
    await tx.execute(sql`set local role authenticated`);
    return consulta(tx);
  });
}
