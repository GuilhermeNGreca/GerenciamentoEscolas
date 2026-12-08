import { z } from 'zod';

/** Papéis que o dono pode dar pela tela de equipe. */
export const PAPEIS_DA_EQUIPE = ['professor', 'gestor'] as const;
export type PapelDaEquipe = (typeof PAPEIS_DA_EQUIPE)[number];

const papel = z.enum(PAPEIS_DA_EQUIPE, { error: 'Escolha o papel.' });

export const novoMembroSchema = z.object({
  nome: z
    .string()
    .trim()
    .min(3, 'Informe o nome completo.')
    .max(120, 'O nome pode ter no máximo 120 caracteres.'),
  // LGPD: a mensagem não repete o e-mail digitado.
  email: z.string().trim().toLowerCase().pipe(z.email('E-mail inválido.')),
  papel,
});
export type NovoMembroValores = { nome: string; email: string; papel: string | null };
export const NOVO_MEMBRO_VAZIO: NovoMembroValores = { nome: '', email: '', papel: 'professor' };
export type DadosNovoMembro = z.output<typeof novoMembroSchema>;

export const alterarPapelSchema = z.object({ membroId: z.uuid(), papel });
