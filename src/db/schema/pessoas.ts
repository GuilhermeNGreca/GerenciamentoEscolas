import { date, foreignKey, index, pgTable, text, unique, uuid } from 'drizzle-orm/pg-core';
import { authUsers } from 'drizzle-orm/supabase';

import { colunaEscolaId, colunasPadrao } from './comuns';
import { escolas } from './escolas';
import { niveis } from './modalidades';

// Dados pessoais (CPF, telefone, saúde) seguem a LGPD: nunca em logs, URLs ou mensagens de erro.

export const responsaveis = pgTable(
  'responsaveis',
  {
    ...colunasPadrao,
    escolaId: colunaEscolaId().references(() => escolas.id),
    userId: uuid('user_id').references(() => authUsers.id, { onDelete: 'set null' }),
    nome: text('nome').notNull(),
    telefone: text('telefone'),
    email: text('email'),
    cpf: text('cpf'),
    /** Cadastro do pagador no provedor de pagamentos (criado na primeira emissão). */
    clienteIdExterno: text('cliente_id_externo'),
  },
  (t) => [
    unique('responsaveis_escola_id_id_key').on(t.escolaId, t.id),
    index('responsaveis_user_id_idx').on(t.userId),
  ],
);

export const alunos = pgTable(
  'alunos',
  {
    ...colunasPadrao,
    escolaId: colunaEscolaId().references(() => escolas.id),
    responsavelId: uuid('responsavel_id'),
    userId: uuid('user_id').references(() => authUsers.id, { onDelete: 'set null' }),
    nome: text('nome').notNull(),
    dataNascimento: date('data_nascimento'),
    telefone: text('telefone'),
    observacoesSaude: text('observacoes_saude'),
    nivelId: uuid('nivel_id'),
  },
  (t) => [
    unique('alunos_escola_id_id_key').on(t.escolaId, t.id),
    index('alunos_responsavel_id_idx').on(t.responsavelId),
    index('alunos_user_id_idx').on(t.userId),
    foreignKey({
      name: 'alunos_responsavel_fk',
      columns: [t.escolaId, t.responsavelId],
      foreignColumns: [responsaveis.escolaId, responsaveis.id],
    }),
    foreignKey({
      name: 'alunos_nivel_fk',
      columns: [t.escolaId, t.nivelId],
      foreignColumns: [niveis.escolaId, niveis.id],
    }),
  ],
);
