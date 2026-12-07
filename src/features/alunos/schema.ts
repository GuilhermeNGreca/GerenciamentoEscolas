import { z } from 'zod';

import { hojeEmSaoPaulo } from '@/lib/datas';
import { cpfValido, normalizarCelular, somenteDigitos } from '@/lib/validacao';

// LGPD: as mensagens de erro nunca repetem o dado digitado (CPF, celular, e-mail).

const MSG_CELULAR = 'Celular inválido. Use DDD + número, ex.: (35) 99999-0001.';

const nome = z
  .string()
  .trim()
  .min(3, 'Informe o nome completo.')
  .max(120, 'O nome pode ter no máximo 120 caracteres.');

export function textoOpcional(maximo: number) {
  return z
    .string()
    .trim()
    .max(maximo, `Use no máximo ${maximo} caracteres.`)
    .transform((valor) => (valor === '' ? null : valor));
}

export const celularObrigatorio = z.string().transform((valor, ctx) => {
  if (valor.trim() === '') {
    ctx.addIssue({ code: 'custom', message: 'Informe o celular com DDD.' });
    return z.NEVER;
  }
  const celular = normalizarCelular(valor);
  if (!celular) {
    ctx.addIssue({ code: 'custom', message: MSG_CELULAR });
    return z.NEVER;
  }
  return celular;
});

const celularOpcional = z.string().transform((valor, ctx): string | null => {
  if (valor.trim() === '') return null;
  const celular = normalizarCelular(valor);
  if (!celular) {
    ctx.addIssue({ code: 'custom', message: MSG_CELULAR });
    return z.NEVER;
  }
  return celular;
});

const emailOpcional = z
  .string()
  .trim()
  .toLowerCase()
  .transform((valor, ctx): string | null => {
    if (valor === '') return null;
    if (!z.email().safeParse(valor).success) {
      ctx.addIssue({ code: 'custom', message: 'E-mail inválido.' });
      return z.NEVER;
    }
    return valor;
  });

const cpfOpcional = z.string().transform((valor, ctx): string | null => {
  if (valor.trim() === '') return null;
  if (!cpfValido(valor)) {
    ctx.addIssue({ code: 'custom', message: 'CPF inválido.' });
    return z.NEVER;
  }
  return somenteDigitos(valor);
});

const idOpcional = z
  .string()
  .nullable()
  .transform((valor) => (valor ? valor : null))
  .pipe(z.uuid('Opção inválida.').nullable());

const DATA = /^\d{4}-\d{2}-\d{2}$/;

/** Data de nascimento (AAAA-MM-DD), opcional, entre 1900 e hoje. */
const dataNascimento = z
  .string()
  .nullable()
  .transform((valor, ctx): string | null => {
    if (!valor) return null;
    if (!DATA.test(valor) || Number.isNaN(Date.parse(valor))) {
      ctx.addIssue({ code: 'custom', message: 'Data inválida.' });
      return z.NEVER;
    }
    if (valor < '1900-01-01' || valor > hojeEmSaoPaulo()) {
      ctx.addIssue({ code: 'custom', message: 'A data de nascimento não pode ser no futuro.' });
      return z.NEVER;
    }
    return valor;
  });

export const responsavelSchema = z.object({
  nome,
  telefone: celularObrigatorio,
  email: emailOpcional,
  cpf: cpfOpcional,
});

export type ResponsavelFormValores = z.input<typeof responsavelSchema>;
export type DadosResponsavel = z.output<typeof responsavelSchema>;

export const MODOS_RESPONSAVEL = ['existente', 'novo', 'nenhum'] as const;

/**
 * Formulário do aluno. Os campos do responsável ficam "achatados" (responsavelNome etc.) porque o
 * formulário é um só; a validação deles depende do modo escolhido.
 */
export const alunoFormSchema = z
  .object({
    nome,
    dataNascimento,
    telefone: celularOpcional,
    observacoesSaude: textoOpcional(2000),
    nivelId: idOpcional,
    modoResponsavel: z.enum(MODOS_RESPONSAVEL, 'Escolha uma opção.'),
    responsavelId: z.string(),
    responsavelNome: z.string(),
    responsavelTelefone: z.string(),
    responsavelEmail: z.string(),
    responsavelCpf: z.string(),
  })
  .transform((dados, ctx) => {
    const aluno = {
      nome: dados.nome,
      dataNascimento: dados.dataNascimento,
      telefone: dados.telefone,
      observacoesSaude: dados.observacoesSaude,
      nivelId: dados.nivelId,
    };

    if (dados.modoResponsavel === 'existente') {
      if (!z.uuid().safeParse(dados.responsavelId).success) {
        ctx.addIssue({
          code: 'custom',
          message: 'Escolha o responsável.',
          path: ['responsavelId'],
        });
        return z.NEVER;
      }
      return { aluno, responsavel: { modo: 'existente' as const, id: dados.responsavelId } };
    }

    if (dados.modoResponsavel === 'novo') {
      const responsavel = responsavelSchema.safeParse({
        nome: dados.responsavelNome,
        telefone: dados.responsavelTelefone,
        email: dados.responsavelEmail,
        cpf: dados.responsavelCpf,
      });
      if (!responsavel.success) {
        for (const issue of responsavel.error.issues) {
          const campo = String(issue.path[0] ?? 'nome');
          ctx.addIssue({
            code: 'custom',
            message: issue.message,
            path: [`responsavel${campo[0]!.toUpperCase()}${campo.slice(1)}`],
          });
        }
        return z.NEVER;
      }
      return { aluno, responsavel: { modo: 'novo' as const, dados: responsavel.data } };
    }

    // Sem responsável (aluno adulto): o celular do próprio aluno dá acesso ao portal.
    if (!aluno.telefone) {
      ctx.addIssue({
        code: 'custom',
        message: 'Sem responsável, informe o celular do aluno (é ele que dá acesso ao portal).',
        path: ['telefone'],
      });
      return z.NEVER;
    }
    return { aluno, responsavel: { modo: 'nenhum' as const } };
  });

export type AlunoFormValores = z.input<typeof alunoFormSchema>;
export type DadosAlunoForm = z.output<typeof alunoFormSchema>;

export const ALUNO_FORM_VAZIO: AlunoFormValores = {
  nome: '',
  dataNascimento: null,
  telefone: '',
  observacoesSaude: '',
  nivelId: null,
  modoResponsavel: 'novo',
  responsavelId: '',
  responsavelNome: '',
  responsavelTelefone: '',
  responsavelEmail: '',
  responsavelCpf: '',
};
