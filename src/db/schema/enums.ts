import { pgEnum } from 'drizzle-orm/pg-core';

export const papelMembro = pgEnum('papel_membro', ['dono', 'gestor', 'professor']);

export const periodicidadePlano = pgEnum('periodicidade_plano', [
  'mensal',
  'trimestral',
  'semestral',
  'anual',
  'pacote',
]);

export const statusMatricula = pgEnum('status_matricula', ['ativa', 'pausada', 'cancelada']);

export const statusCobranca = pgEnum('status_cobranca', [
  'pendente',
  'paga',
  'atrasada',
  'cancelada',
]);

export const metodoPagamento = pgEnum('metodo_pagamento', ['pix', 'boleto', 'cartao', 'dinheiro']);

export const statusLead = pgEnum('status_lead', [
  'novo',
  'contatado',
  'aula_experimental',
  'matriculado',
  'perdido',
]);
