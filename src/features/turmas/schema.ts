import { z } from 'zod';

import { indicesSobrepostos } from './horarios';

/** Valor do Select de modalidade que abre o campo para criar uma modalidade nova. */
export const NOVA_MODALIDADE = '__nova__';

const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

const horarioSchema = z
  .object({
    diaSemana: z
      .string('Escolha o dia.')
      .nullable()
      .refine((valor) => valor !== null && /^[0-6]$/.test(valor), 'Escolha o dia.')
      .transform(Number),
    horaInicio: z.string().regex(HORA, 'Informe o início (ex.: 15:00).'),
    horaFim: z.string().regex(HORA, 'Informe o fim (ex.: 16:00).'),
  })
  // A ordem só é conferida quando as duas horas são válidas (evita dois erros no mesmo horário).
  .refine((h) => !HORA.test(h.horaInicio) || !HORA.test(h.horaFim) || h.horaFim > h.horaInicio, {
    message: 'O fim deve ser depois do início.',
    path: ['horaFim'],
  });

export type HorarioFormValores = z.input<typeof horarioSchema>;

/** Campo numérico opcional do formulário ('' = vazio) → inteiro ou null. */
function inteiroOpcional(minimo: number, maximo: number, mensagem: string) {
  return z
    .union([z.number(), z.literal('')])
    .transform((valor) => (valor === '' ? null : valor))
    .pipe(z.number().int(mensagem).min(minimo, mensagem).max(maximo, mensagem).nullable());
}

export const turmaFormSchema = z
  .object({
    nome: z
      .string()
      .trim()
      .min(2, 'Informe o nome da turma.')
      .max(80, 'Use no máximo 80 caracteres.'),
    modalidadeId: z.string().nullable(),
    modalidadeNova: z.string().trim(),
    professorId: z
      .string()
      .nullable()
      .transform((valor) => (valor ? valor : null))
      .pipe(z.uuid('Professor inválido.').nullable()),
    capacidade: inteiroOpcional(1, 500, 'A capacidade deve ser um número de 1 a 500.'),
    faixaEtariaMin: inteiroOpcional(0, 120, 'Idade inválida.'),
    faixaEtariaMax: inteiroOpcional(0, 120, 'Idade inválida.'),
    horarios: z.array(horarioSchema).max(14, 'Use no máximo 14 horários.'),
  })
  .superRefine((dados, ctx) => {
    if (
      dados.faixaEtariaMin !== null &&
      dados.faixaEtariaMax !== null &&
      dados.faixaEtariaMin > dados.faixaEtariaMax
    ) {
      ctx.addIssue({
        code: 'custom',
        message: 'A idade máxima deve ser maior ou igual à mínima.',
        path: ['faixaEtariaMax'],
      });
    }
    for (const indice of indicesSobrepostos(dados.horarios)) {
      ctx.addIssue({
        code: 'custom',
        message: 'Este horário se sobrepõe a outro da turma.',
        path: ['horarios', indice, 'horaInicio'],
      });
    }
  })
  .transform((dados, ctx) => {
    const { modalidadeId, modalidadeNova, ...turma } = dados;
    if (modalidadeId === NOVA_MODALIDADE) {
      if (modalidadeNova.length < 2 || modalidadeNova.length > 60) {
        ctx.addIssue({
          code: 'custom',
          message: 'Informe o nome da nova modalidade.',
          path: ['modalidadeNova'],
        });
        return z.NEVER;
      }
      return { ...turma, modalidade: { modo: 'nova' as const, nome: modalidadeNova } };
    }
    if (!modalidadeId || !z.uuid().safeParse(modalidadeId).success) {
      ctx.addIssue({ code: 'custom', message: 'Escolha a modalidade.', path: ['modalidadeId'] });
      return z.NEVER;
    }
    return { ...turma, modalidade: { modo: 'existente' as const, id: modalidadeId } };
  });

export type TurmaFormValores = z.input<typeof turmaFormSchema>;
export type DadosTurma = z.output<typeof turmaFormSchema>;

export const TURMA_FORM_VAZIA: TurmaFormValores = {
  nome: '',
  modalidadeId: null,
  modalidadeNova: '',
  professorId: null,
  capacidade: '',
  faixaEtariaMin: '',
  faixaEtariaMax: '',
  horarios: [],
};

export const HORARIO_VAZIO: HorarioFormValores = { diaSemana: null, horaInicio: '', horaFim: '' };
