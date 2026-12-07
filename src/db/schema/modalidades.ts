import { foreignKey, index, integer, pgTable, text, unique, uuid } from 'drizzle-orm/pg-core';

import { colunaEscolaId, colunasPadrao } from './comuns';
import { escolas } from './escolas';

export const modalidades = pgTable(
  'modalidades',
  {
    ...colunasPadrao,
    escolaId: colunaEscolaId().references(() => escolas.id),
    nome: text('nome').notNull(),
    descricao: text('descricao'),
  },
  (t) => [unique('modalidades_escola_id_id_key').on(t.escolaId, t.id)],
);

/** Níveis, faixas ou categorias de uma modalidade (ex.: faixa azul, Sub-11, Intermediário). */
export const niveis = pgTable(
  'niveis',
  {
    ...colunasPadrao,
    escolaId: colunaEscolaId().references(() => escolas.id),
    modalidadeId: uuid('modalidade_id').notNull(),
    nome: text('nome').notNull(),
    ordem: integer('ordem').notNull().default(0),
  },
  (t) => [
    unique('niveis_escola_id_id_key').on(t.escolaId, t.id),
    index('niveis_modalidade_id_idx').on(t.modalidadeId),
    foreignKey({
      name: 'niveis_modalidade_fk',
      columns: [t.escolaId, t.modalidadeId],
      foreignColumns: [modalidades.escolaId, modalidades.id],
    }),
  ],
);
