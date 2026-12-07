import { char, index, pgTable, text, unique, uuid } from 'drizzle-orm/pg-core';
import { authUsers } from 'drizzle-orm/supabase';

import { colunaEscolaId, colunasPadrao } from './comuns';
import { papelMembro } from './enums';

export const escolas = pgTable('escolas', {
  ...colunasPadrao,
  nome: text('nome').notNull(),
  slug: text('slug').notNull().unique(),
  telefone: text('telefone'),
  cidade: text('cidade'),
  uf: char('uf', { length: 2 }),
  logoUrl: text('logo_url'),
});

export const membrosEscola = pgTable(
  'membros_escola',
  {
    ...colunasPadrao,
    escolaId: colunaEscolaId().references(() => escolas.id),
    userId: uuid('user_id')
      .notNull()
      .references(() => authUsers.id),
    papel: papelMembro('papel').notNull(),
    nome: text('nome').notNull(),
  },
  (t) => [
    // Também serve de índice para escola_id e de alvo das FKs compostas (escola_id, id).
    unique('membros_escola_escola_id_id_key').on(t.escolaId, t.id),
    unique('membros_escola_escola_id_user_id_key').on(t.escolaId, t.userId),
    index('membros_escola_user_id_idx').on(t.userId),
  ],
);
