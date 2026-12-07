import { timestamp, uuid } from 'drizzle-orm/pg-core';

/** Colunas presentes em todas as tabelas (seção 6 do CLAUDE.md). */
export const colunasPadrao = {
  id: uuid('id').primaryKey().defaultRandom(),
  criadoEm: timestamp('criado_em', { withTimezone: true }).notNull().defaultNow(),
  // Mantido por gatilho no banco (migração atualizado_em), para valer também fora do Drizzle.
  atualizadoEm: timestamp('atualizado_em', { withTimezone: true }).notNull().defaultNow(),
  arquivadoEm: timestamp('arquivado_em', { withTimezone: true }),
};

/** Coluna `escola_id` das tabelas de negócio (multi-tenant). */
export const colunaEscolaId = () => uuid('escola_id').notNull();
