import { z } from 'zod';

export const salvarChamadaSchema = z
  .object({
    turmaId: z.uuid(),
    data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data inválida.'),
    presencas: z
      .array(z.object({ alunoId: z.uuid(), presente: z.boolean() }))
      .min(1, 'Não há alunos para a chamada.')
      .max(300),
  })
  .refine(
    (dados) => new Set(dados.presencas.map((p) => p.alunoId)).size === dados.presencas.length,
    'Aluno repetido na chamada.',
  );
export type DadosChamada = z.infer<typeof salvarChamadaSchema>;
