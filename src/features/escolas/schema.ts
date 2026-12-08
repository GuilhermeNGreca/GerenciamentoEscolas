import { z } from 'zod';

import { celularObrigatorio } from '@/features/alunos/schema';

export const UFS = [
  'AC',
  'AL',
  'AM',
  'AP',
  'BA',
  'CE',
  'DF',
  'ES',
  'GO',
  'MA',
  'MG',
  'MS',
  'MT',
  'PA',
  'PB',
  'PE',
  'PI',
  'PR',
  'RJ',
  'RN',
  'RO',
  'RR',
  'RS',
  'SC',
  'SE',
  'SP',
  'TO',
] as const;

export const dadosEscolaSchema = z.object({
  nome: z
    .string()
    .trim()
    .min(3, 'Informe o nome da escola.')
    .max(80, 'O nome pode ter no máximo 80 caracteres.'),
  telefone: celularObrigatorio,
  cidade: z
    .string()
    .trim()
    .min(2, 'Informe a cidade.')
    .max(80, 'A cidade pode ter no máximo 80 caracteres.'),
  uf: z.enum(UFS, { error: 'Escolha o estado.' }),
});

export type DadosEscolaValores = {
  nome: string;
  telefone: string;
  cidade: string;
  uf: string | null;
};
export type DadosEscola = z.output<typeof dadosEscolaSchema>;

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Endereço do mini-site (/e/<slug>): minúsculas, números e hífens. */
export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, 'Use pelo menos 3 caracteres.')
  .max(50, 'Use no máximo 50 caracteres.')
  .regex(SLUG, 'Use só letras sem acento, números e hífens (ex.: studio-danca-livre).');

/** "Studio Dança Livre!" → "studio-danca-livre". */
export function sugerirSlug(nome: string): string {
  return nome
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50)
    .replace(/-+$/, '');
}

export const novaEscolaSchema = dadosEscolaSchema
  .extend({
    nomeDono: z
      .string()
      .trim()
      .min(3, 'Informe o seu nome completo.')
      .max(120, 'O nome pode ter no máximo 120 caracteres.'),
    slug: slugSchema,
    modalidade: z
      .string()
      .trim()
      .min(2, 'Informe a modalidade.')
      .max(60, 'Use no máximo 60 caracteres.'),
    planoNome: z
      .string()
      .trim()
      .min(2, 'Informe o nome do plano.')
      .max(60, 'Use no máximo 60 caracteres.'),
    planoValor: z
      .union([z.number(), z.string()])
      .transform((valor) => (typeof valor === 'number' ? valor : Number(valor.replace(',', '.'))))
      .refine(
        (valor) => Number.isFinite(valor) && valor > 0 && valor <= 100_000,
        'Informe o valor.',
      )
      .transform((reais) => Math.round(reais * 100)),
    // Campo escondido: só robôs preenchem.
    site: z.string().max(0, 'Não foi possível criar a escola.'),
  })
  .transform(({ planoValor, site: _site, ...dados }) => ({
    ...dados,
    planoValorCentavos: planoValor,
  }));

export type NovaEscolaValores = {
  nomeDono: string;
  nome: string;
  telefone: string;
  cidade: string;
  uf: string | null;
  slug: string;
  modalidade: string;
  planoNome: string;
  planoValor: number | string;
  site: string;
};
export type DadosNovaEscola = z.output<typeof novaEscolaSchema>;
