import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';

import { obterDatabaseUrl } from './env';
import * as schema from './schema';

// Reaproveita a conexão entre recarregamentos do `next dev` para não esgotar o pool.
const globalParaDb = globalThis as typeof globalThis & { conexaoPostgres?: postgres.Sql };

const conexao = globalParaDb.conexaoPostgres ?? postgres(obterDatabaseUrl(), { prepare: false });

if (process.env.NODE_ENV !== 'production') {
  globalParaDb.conexaoPostgres = conexao;
}

export const db = drizzle(conexao, { schema });
export type Db = typeof db;
