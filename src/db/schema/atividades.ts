import {
  boolean,
  date,
  foreignKey,
  index,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';

import { colunaEscolaId, colunasPadrao } from './comuns';
import { statusLead } from './enums';
import { escolas, membrosEscola } from './escolas';
import { alunos } from './pessoas';
import { turmas } from './turmas';

export const presencas = pgTable(
  'presencas',
  {
    ...colunasPadrao,
    escolaId: colunaEscolaId().references(() => escolas.id),
    turmaId: uuid('turma_id').notNull(),
    alunoId: uuid('aluno_id').notNull(),
    data: date('data').notNull(),
    presente: boolean('presente').notNull(),
    registradoPor: uuid('registrado_por'),
  },
  (t) => [
    index('presencas_escola_id_idx').on(t.escolaId),
    // Uma chamada por aluno, turma e dia; também serve de índice para turma_id.
    unique('presencas_turma_id_aluno_id_data_key').on(t.turmaId, t.alunoId, t.data),
    index('presencas_aluno_id_idx').on(t.alunoId),
    foreignKey({
      name: 'presencas_turma_fk',
      columns: [t.escolaId, t.turmaId],
      foreignColumns: [turmas.escolaId, turmas.id],
    }),
    foreignKey({
      name: 'presencas_aluno_fk',
      columns: [t.escolaId, t.alunoId],
      foreignColumns: [alunos.escolaId, alunos.id],
    }),
    foreignKey({
      name: 'presencas_registrado_por_fk',
      columns: [t.escolaId, t.registradoPor],
      foreignColumns: [membrosEscola.escolaId, membrosEscola.id],
    }),
  ],
);

export const leads = pgTable(
  'leads',
  {
    ...colunasPadrao,
    escolaId: colunaEscolaId().references(() => escolas.id),
    nome: text('nome').notNull(),
    telefone: text('telefone'),
    modalidadeInteresse: text('modalidade_interesse'),
    /** De onde o lead veio (ex.: mini-site, Instagram, indicação). */
    origem: text('origem'),
    status: statusLead('status').notNull().default('novo'),
    dataAulaExperimental: timestamp('data_aula_experimental', { withTimezone: true }),
    /** Turma escolhida no mini-site (opcional). */
    turmaInteresseId: uuid('turma_interesse_id'),
    /** Mensagem do visitante ou anotações da escola. */
    observacoes: text('observacoes'),
    /** Quando a pessoa aceitou ser contatada (LGPD). Null em leads cadastrados pela escola. */
    consentimentoEm: timestamp('consentimento_em', { withTimezone: true }),
  },
  (t) => [
    index('leads_escola_id_status_idx').on(t.escolaId, t.status),
    index('leads_escola_id_telefone_idx').on(t.escolaId, t.telefone),
    foreignKey({
      name: 'leads_turma_interesse_fk',
      columns: [t.escolaId, t.turmaInteresseId],
      foreignColumns: [turmas.escolaId, turmas.id],
    }),
  ],
);

export const avisos = pgTable(
  'avisos',
  {
    ...colunasPadrao,
    escolaId: colunaEscolaId().references(() => escolas.id),
    /** Nulo = aviso para a escola toda. */
    turmaId: uuid('turma_id'),
    titulo: text('titulo').notNull(),
    mensagem: text('mensagem').notNull(),
    enviadoPor: uuid('enviado_por'),
  },
  (t) => [
    index('avisos_escola_id_idx').on(t.escolaId),
    index('avisos_turma_id_idx').on(t.turmaId),
    foreignKey({
      name: 'avisos_turma_fk',
      columns: [t.escolaId, t.turmaId],
      foreignColumns: [turmas.escolaId, turmas.id],
    }),
    foreignKey({
      name: 'avisos_enviado_por_fk',
      columns: [t.escolaId, t.enviadoPor],
      foreignColumns: [membrosEscola.escolaId, membrosEscola.id],
    }),
  ],
);
