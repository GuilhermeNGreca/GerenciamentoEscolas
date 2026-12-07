import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  foreignKey,
  index,
  integer,
  pgTable,
  smallint,
  text,
  time,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';

import { colunaEscolaId, colunasPadrao } from './comuns';
import { escolas, membrosEscola } from './escolas';
import { modalidades } from './modalidades';

export const turmas = pgTable(
  'turmas',
  {
    ...colunasPadrao,
    escolaId: colunaEscolaId().references(() => escolas.id),
    modalidadeId: uuid('modalidade_id').notNull(),
    professorId: uuid('professor_id'),
    nome: text('nome').notNull(),
    capacidade: integer('capacidade'),
    faixaEtariaMin: integer('faixa_etaria_min'),
    faixaEtariaMax: integer('faixa_etaria_max'),
    ativa: boolean('ativa').notNull().default(true),
  },
  (t) => [
    unique('turmas_escola_id_id_key').on(t.escolaId, t.id),
    index('turmas_modalidade_id_idx').on(t.modalidadeId),
    index('turmas_professor_id_idx').on(t.professorId),
    foreignKey({
      name: 'turmas_modalidade_fk',
      columns: [t.escolaId, t.modalidadeId],
      foreignColumns: [modalidades.escolaId, modalidades.id],
    }),
    foreignKey({
      name: 'turmas_professor_fk',
      columns: [t.escolaId, t.professorId],
      foreignColumns: [membrosEscola.escolaId, membrosEscola.id],
    }),
    check('turmas_capacidade_check', sql`${t.capacidade} is null or ${t.capacidade} > 0`),
    check(
      'turmas_faixa_etaria_check',
      sql`${t.faixaEtariaMin} is null or ${t.faixaEtariaMax} is null or ${t.faixaEtariaMin} <= ${t.faixaEtariaMax}`,
    ),
  ],
);

export const horariosTurma = pgTable(
  'horarios_turma',
  {
    ...colunasPadrao,
    escolaId: colunaEscolaId().references(() => escolas.id),
    turmaId: uuid('turma_id').notNull(),
    /** 0 = domingo … 6 = sábado. */
    diaSemana: smallint('dia_semana').notNull(),
    horaInicio: time('hora_inicio').notNull(),
    horaFim: time('hora_fim').notNull(),
  },
  (t) => [
    index('horarios_turma_escola_id_idx').on(t.escolaId),
    index('horarios_turma_turma_id_idx').on(t.turmaId),
    foreignKey({
      name: 'horarios_turma_turma_fk',
      columns: [t.escolaId, t.turmaId],
      foreignColumns: [turmas.escolaId, turmas.id],
    }),
    check('horarios_turma_dia_semana_check', sql`${t.diaSemana} between 0 and 6`),
    check('horarios_turma_horas_check', sql`${t.horaFim} > ${t.horaInicio}`),
  ],
);
