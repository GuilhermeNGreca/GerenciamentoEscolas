import { relations } from 'drizzle-orm';

import { avisos, leads, presencas } from './atividades';
import { escolas, membrosEscola } from './escolas';
import { cobrancas, matriculas, planos } from './financeiro';
import { modalidades, niveis } from './modalidades';
import { alunos, responsaveis } from './pessoas';
import { horariosTurma, turmas } from './turmas';

export const escolasRelations = relations(escolas, ({ many }) => ({
  membros: many(membrosEscola),
  modalidades: many(modalidades),
  turmas: many(turmas),
  alunos: many(alunos),
  responsaveis: many(responsaveis),
  planos: many(planos),
  leads: many(leads),
  avisos: many(avisos),
}));

export const membrosEscolaRelations = relations(membrosEscola, ({ one, many }) => ({
  escola: one(escolas, { fields: [membrosEscola.escolaId], references: [escolas.id] }),
  turmas: many(turmas),
}));

export const modalidadesRelations = relations(modalidades, ({ one, many }) => ({
  escola: one(escolas, { fields: [modalidades.escolaId], references: [escolas.id] }),
  niveis: many(niveis),
  turmas: many(turmas),
}));

export const niveisRelations = relations(niveis, ({ one, many }) => ({
  modalidade: one(modalidades, { fields: [niveis.modalidadeId], references: [modalidades.id] }),
  alunos: many(alunos),
}));

export const turmasRelations = relations(turmas, ({ one, many }) => ({
  escola: one(escolas, { fields: [turmas.escolaId], references: [escolas.id] }),
  modalidade: one(modalidades, { fields: [turmas.modalidadeId], references: [modalidades.id] }),
  professor: one(membrosEscola, { fields: [turmas.professorId], references: [membrosEscola.id] }),
  horarios: many(horariosTurma),
  matriculas: many(matriculas),
  presencas: many(presencas),
  avisos: many(avisos),
}));

export const horariosTurmaRelations = relations(horariosTurma, ({ one }) => ({
  turma: one(turmas, { fields: [horariosTurma.turmaId], references: [turmas.id] }),
}));

export const responsaveisRelations = relations(responsaveis, ({ one, many }) => ({
  escola: one(escolas, { fields: [responsaveis.escolaId], references: [escolas.id] }),
  alunos: many(alunos),
}));

export const alunosRelations = relations(alunos, ({ one, many }) => ({
  escola: one(escolas, { fields: [alunos.escolaId], references: [escolas.id] }),
  responsavel: one(responsaveis, {
    fields: [alunos.responsavelId],
    references: [responsaveis.id],
  }),
  nivel: one(niveis, { fields: [alunos.nivelId], references: [niveis.id] }),
  matriculas: many(matriculas),
  cobrancas: many(cobrancas),
  presencas: many(presencas),
}));

export const planosRelations = relations(planos, ({ one, many }) => ({
  escola: one(escolas, { fields: [planos.escolaId], references: [escolas.id] }),
  matriculas: many(matriculas),
}));

export const matriculasRelations = relations(matriculas, ({ one, many }) => ({
  aluno: one(alunos, { fields: [matriculas.alunoId], references: [alunos.id] }),
  turma: one(turmas, { fields: [matriculas.turmaId], references: [turmas.id] }),
  plano: one(planos, { fields: [matriculas.planoId], references: [planos.id] }),
  cobrancas: many(cobrancas),
}));

export const cobrancasRelations = relations(cobrancas, ({ one }) => ({
  matricula: one(matriculas, { fields: [cobrancas.matriculaId], references: [matriculas.id] }),
  aluno: one(alunos, { fields: [cobrancas.alunoId], references: [alunos.id] }),
}));

export const presencasRelations = relations(presencas, ({ one }) => ({
  turma: one(turmas, { fields: [presencas.turmaId], references: [turmas.id] }),
  aluno: one(alunos, { fields: [presencas.alunoId], references: [alunos.id] }),
  registradoPor: one(membrosEscola, {
    fields: [presencas.registradoPor],
    references: [membrosEscola.id],
  }),
}));

export const leadsRelations = relations(leads, ({ one }) => ({
  escola: one(escolas, { fields: [leads.escolaId], references: [escolas.id] }),
}));

export const avisosRelations = relations(avisos, ({ one }) => ({
  escola: one(escolas, { fields: [avisos.escolaId], references: [escolas.id] }),
  turma: one(turmas, { fields: [avisos.turmaId], references: [turmas.id] }),
  enviadoPor: one(membrosEscola, { fields: [avisos.enviadoPor], references: [membrosEscola.id] }),
}));
