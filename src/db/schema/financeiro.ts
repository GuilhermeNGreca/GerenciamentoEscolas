import { sql } from 'drizzle-orm';
import {
  check,
  date,
  foreignKey,
  index,
  integer,
  pgTable,
  smallint,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

import { colunaEscolaId, colunasPadrao } from './comuns';
import {
  formaDeEmissao,
  metodoPagamento,
  periodicidadePlano,
  statusCobranca,
  statusMatricula,
  tipoLembrete,
} from './enums';
import { escolas } from './escolas';
import { alunos } from './pessoas';
import { turmas } from './turmas';

// Valores de dinheiro sempre em centavos (integer). Ex.: R$ 150,00 → 15000.

export const planos = pgTable(
  'planos',
  {
    ...colunasPadrao,
    escolaId: colunaEscolaId().references(() => escolas.id),
    nome: text('nome').notNull(),
    valorCentavos: integer('valor_centavos').notNull(),
    periodicidade: periodicidadePlano('periodicidade').notNull(),
    quantidadeAulas: integer('quantidade_aulas'),
  },
  (t) => [
    unique('planos_escola_id_id_key').on(t.escolaId, t.id),
    check('planos_valor_centavos_check', sql`${t.valorCentavos} >= 0`),
    check(
      'planos_quantidade_aulas_check',
      sql`${t.quantidadeAulas} is null or ${t.quantidadeAulas} > 0`,
    ),
  ],
);

export const matriculas = pgTable(
  'matriculas',
  {
    ...colunasPadrao,
    escolaId: colunaEscolaId().references(() => escolas.id),
    alunoId: uuid('aluno_id').notNull(),
    turmaId: uuid('turma_id').notNull(),
    planoId: uuid('plano_id').notNull(),
    diaVencimento: smallint('dia_vencimento').notNull(),
    descontoCentavos: integer('desconto_centavos').notNull().default(0),
    status: statusMatricula('status').notNull().default('ativa'),
    dataInicio: date('data_inicio').notNull(),
    dataFim: date('data_fim'),
  },
  (t) => [
    unique('matriculas_escola_id_id_key').on(t.escolaId, t.id),
    index('matriculas_aluno_id_idx').on(t.alunoId),
    index('matriculas_turma_id_idx').on(t.turmaId),
    index('matriculas_plano_id_idx').on(t.planoId),
    foreignKey({
      name: 'matriculas_aluno_fk',
      columns: [t.escolaId, t.alunoId],
      foreignColumns: [alunos.escolaId, alunos.id],
    }),
    foreignKey({
      name: 'matriculas_turma_fk',
      columns: [t.escolaId, t.turmaId],
      foreignColumns: [turmas.escolaId, turmas.id],
    }),
    foreignKey({
      name: 'matriculas_plano_fk',
      columns: [t.escolaId, t.planoId],
      foreignColumns: [planos.escolaId, planos.id],
    }),
    // Até 28 para o vencimento existir em todos os meses.
    check('matriculas_dia_vencimento_check', sql`${t.diaVencimento} between 1 and 28`),
    check('matriculas_desconto_centavos_check', sql`${t.descontoCentavos} >= 0`),
    check('matriculas_datas_check', sql`${t.dataFim} is null or ${t.dataFim} >= ${t.dataInicio}`),
  ],
);

export const cobrancas = pgTable(
  'cobrancas',
  {
    ...colunasPadrao,
    escolaId: colunaEscolaId().references(() => escolas.id),
    matriculaId: uuid('matricula_id').notNull(),
    alunoId: uuid('aluno_id').notNull(),
    descricao: text('descricao').notNull(),
    valorCentavos: integer('valor_centavos').notNull(),
    vencimento: date('vencimento').notNull(),
    /** Mês a que a cobrança se refere, sempre no dia 1 (ex.: 2026-12-01). */
    competencia: date('competencia').notNull(),
    status: statusCobranca('status').notNull().default('pendente'),
    pagoEm: timestamp('pago_em', { withTimezone: true }),
    metodo: metodoPagamento('metodo'),
    /** Identificador da cobrança no provedor de pagamentos. */
    idExterno: text('id_externo').unique(),
    /** Pix ou boleto emitido no provedor (null: ainda não emitida). */
    formaEmitida: formaDeEmissao('forma_emitida'),
    pixCopiaECola: text('pix_copia_e_cola'),
    boletoUrl: text('boleto_url'),
    boletoLinhaDigitavel: text('boleto_linha_digitavel'),
    emitidaEm: timestamp('emitida_em', { withTimezone: true }),
  },
  (t) => [
    unique('cobrancas_escola_id_id_key').on(t.escolaId, t.id),
    index('cobrancas_escola_id_status_vencimento_idx').on(t.escolaId, t.status, t.vencimento),
    index('cobrancas_matricula_id_idx').on(t.matriculaId),
    index('cobrancas_aluno_id_idx').on(t.alunoId),
    // Uma cobrança por matrícula e mês; a cancelada libera o mês para gerar outra.
    uniqueIndex('cobrancas_matricula_competencia_idx')
      .on(t.matriculaId, t.competencia)
      .where(sql`${t.status} <> 'cancelada'`),
    foreignKey({
      name: 'cobrancas_matricula_fk',
      columns: [t.escolaId, t.matriculaId],
      foreignColumns: [matriculas.escolaId, matriculas.id],
    }),
    foreignKey({
      name: 'cobrancas_aluno_fk',
      columns: [t.escolaId, t.alunoId],
      foreignColumns: [alunos.escolaId, alunos.id],
    }),
    check('cobrancas_valor_centavos_check', sql`${t.valorCentavos} >= 0`),
    check('cobrancas_competencia_check', sql`extract(day from ${t.competencia}) = 1`),
    check('cobrancas_pago_em_check', sql`${t.status} <> 'paga' or ${t.pagoEm} is not null`),
  ],
);

/** Lembrete de mensalidade enviado por WhatsApp: no máximo um de cada tipo por cobrança. */
export const lembretesCobranca = pgTable(
  'lembretes_cobranca',
  {
    ...colunasPadrao,
    escolaId: colunaEscolaId().references(() => escolas.id),
    cobrancaId: uuid('cobranca_id').notNull(),
    tipo: tipoLembrete('tipo').notNull(),
    enviadoEm: timestamp('enviado_em', { withTimezone: true }).notNull().defaultNow(),
    idMensagem: text('id_mensagem'),
  },
  (t) => [
    unique('lembretes_cobranca_cobranca_id_tipo_key').on(t.cobrancaId, t.tipo),
    index('lembretes_cobranca_escola_id_idx').on(t.escolaId),
    foreignKey({
      name: 'lembretes_cobranca_cobranca_fk',
      columns: [t.escolaId, t.cobrancaId],
      foreignColumns: [cobrancas.escolaId, cobrancas.id],
    }),
  ],
);
