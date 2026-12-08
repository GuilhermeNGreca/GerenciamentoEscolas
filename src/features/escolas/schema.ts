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
