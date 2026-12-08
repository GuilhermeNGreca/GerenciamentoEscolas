import { z } from 'zod';

import { textoOpcional } from '@/features/alunos/schema';

export const modalidadeFormSchema = z.object({
  nome: z
    .string()
    .trim()
    .min(2, 'Informe o nome da modalidade.')
    .max(60, 'O nome pode ter no máximo 60 caracteres.'),
  descricao: textoOpcional(300),
});
export type ModalidadeFormValores = z.input<typeof modalidadeFormSchema>;
export type DadosModalidade = z.output<typeof modalidadeFormSchema>;
export const MODALIDADE_FORM_VAZIO: ModalidadeFormValores = { nome: '', descricao: '' };

export const nivelFormSchema = z.object({
  nome: z
    .string()
    .trim()
    .min(2, 'Informe o nome do nível.')
    .max(40, 'O nome pode ter no máximo 40 caracteres.'),
});
export type NivelFormValores = z.input<typeof nivelFormSchema>;

export const DIRECOES = ['subir', 'descer'] as const;
export type Direcao = (typeof DIRECOES)[number];
