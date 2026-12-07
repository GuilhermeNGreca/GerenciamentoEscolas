import { z } from 'zod';

import { celularObrigatorio, textoOpcional } from '@/features/alunos/schema';

export const ETAPAS_LEAD = [
  'novo',
  'contatado',
  'aula_experimental',
  'matriculado',
  'perdido',
] as const;
export type EtapaLead = (typeof ETAPAS_LEAD)[number];

export const ORIGENS_LEAD = [
  'Mini-site',
  'Instagram',
  'WhatsApp',
  'Indicação',
  'Panfleto',
  'Outro',
] as const;

const nomeContato = z
  .string()
  .trim()
  .min(3, 'Informe o nome.')
  .max(120, 'O nome pode ter no máximo 120 caracteres.');

/** Formulário público do mini-site. `site` é um campo invisível: só robôs o preenchem. */
export const pedidoAulaSchema = z.object({
  nome: nomeContato,
  telefone: celularObrigatorio,
  turmaId: z.union([z.literal(''), z.uuid()]).transform((v) => (v === '' ? null : v)),
  idade: z
    .union([
      z.literal(''),
      z.number().int('Idade inválida.').min(1, 'Idade inválida.').max(99, 'Idade inválida.'),
    ])
    .transform((v) => (v === '' ? null : v)),
  mensagem: textoOpcional(500),
  consentimento: z.literal(true, { error: 'Para enviar, autorize o contato da escola.' }),
  site: z.string().max(200).optional(),
});
export type DadosPedidoAula = z.output<typeof pedidoAulaSchema>;

/** Valores do formulário (a caixa de consentimento começa desmarcada). */
export type PedidoAulaValores = {
  nome: string;
  telefone: string;
  turmaId: string;
  idade: number | '';
  mensagem: string;
  consentimento: boolean;
  site: string;
};

export function pedidoAulaVazio(turmaId = ''): PedidoAulaValores {
  return {
    nome: '',
    telefone: '',
    turmaId,
    idade: '',
    mensagem: '',
    consentimento: false,
    site: '',
  };
}

/** Cadastro e edição de lead no painel. */
export const leadFormSchema = z.object({
  nome: nomeContato,
  telefone: celularObrigatorio,
  modalidadeInteresse: textoOpcional(80),
  turmaInteresseId: z
    .string()
    .nullable()
    .transform((v) => v || null)
    .pipe(z.uuid().nullable()),
  origem: z.enum(ORIGENS_LEAD, { error: 'Escolha a origem.' }),
  observacoes: textoOpcional(1000),
});
export type LeadFormValores = {
  nome: string;
  telefone: string;
  modalidadeInteresse: string;
  turmaInteresseId: string | null;
  origem: (typeof ORIGENS_LEAD)[number] | null;
  observacoes: string;
};
export type DadosLead = z.output<typeof leadFormSchema>;

export const LEAD_FORM_VAZIO: LeadFormValores = {
  nome: '',
  telefone: '',
  modalidadeInteresse: '',
  turmaInteresseId: null,
  origem: null,
  observacoes: '',
};

export const alterarEtapaSchema = z.object({
  leadId: z.uuid(),
  etapa: z.enum(ETAPAS_LEAD),
});

export const agendarAulaSchema = z.object({
  leadId: z.uuid(),
  data: z.string({ error: 'Informe a data.' }).regex(/^\d{4}-\d{2}-\d{2}$/, 'Informe a data.'),
  hora: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Informe a hora.'),
});
export const agendarAulaFormSchema = agendarAulaSchema.omit({ leadId: true });
