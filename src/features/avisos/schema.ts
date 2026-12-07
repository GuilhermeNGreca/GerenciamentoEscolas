import { z } from 'zod';

/** Valor do campo "Para" que significa a escola toda (turma_id nulo). */
export const ESCOLA_TODA = 'escola';

export const avisoFormSchema = z.object({
  titulo: z
    .string()
    .trim()
    .min(3, 'Informe o título.')
    .max(120, 'O título pode ter no máximo 120 caracteres.'),
  mensagem: z
    .string()
    .trim()
    .min(3, 'Escreva a mensagem.')
    .max(2000, 'A mensagem pode ter no máximo 2.000 caracteres.'),
  destino: z
    .string({ error: 'Escolha para quem é o aviso.' })
    .refine(
      (v) => v === ESCOLA_TODA || z.uuid().safeParse(v).success,
      'Escolha para quem é o aviso.',
    ),
});

export type AvisoFormValores = { titulo: string; mensagem: string; destino: string | null };
export const AVISO_FORM_VAZIO: AvisoFormValores = { titulo: '', mensagem: '', destino: null };

export type DadosAviso = { titulo: string; mensagem: string; turmaId: string | null };

export function paraDadosAviso(valores: z.output<typeof avisoFormSchema>): DadosAviso {
  return {
    titulo: valores.titulo,
    mensagem: valores.mensagem,
    turmaId: valores.destino === ESCOLA_TODA ? null : valores.destino,
  };
}
