import { existsSync } from 'node:fs';

import { defineConfig } from 'drizzle-kit';

import { obterDatabaseUrl } from './src/db/env';

if (!process.env.DATABASE_URL && existsSync('.env.local')) {
  process.loadEnvFile('.env.local');
}

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/db/schema/index.ts',
  out: './src/db/migrations',
  dbCredentials: { url: obterDatabaseUrl() },
  // Os schemas auth, storage etc. pertencem ao Supabase; o Drizzle só gerencia o public.
  schemaFilter: ['public'],
  entities: { roles: { provider: 'supabase' } },
  migrations: { schema: 'drizzle', table: '__drizzle_migrations' },
  strict: true,
  verbose: true,
});
