import { z } from 'zod';

const DATA = /^\d{4}-\d{2}-\d{2}$/;

export const matriculaSchema = z.object({
  turmaId: z.uuid('Escolha a turma.'),
  planoId: z.uuid('Escolha o plano.'),
  diaVencimento: z.coerce
    .number<number | string>('Informe o dia do vencimento.')
    .int('O vencimento deve ser um dia de 1 a 28.')
    .min(1, 'O vencimento deve ser um dia de 1 a 28.')
    .max(28, 'O vencimento deve ser um dia de 1 a 28.'),
  /** Desconto digitado em reais (ex.: 10,50) e gravado em centavos. */
  descontoReais: z
    .union([z.number(), z.literal('')])
    .transform((valor) => (valor === '' ? 0 : valor))
    .pipe(
      z.number().min(0, 'O desconto não pode ser negativo.').max(100_000, 'Desconto inválido.'),
    ),
  dataInicio: z
    .string()
    .nullable()
    .transform((valor, ctx): string => {
      if (!valor || !DATA.test(valor) || Number.isNaN(Date.parse(valor))) {
        ctx.addIssue({ code: 'custom', message: 'Informe a data de início.' });
        return z.NEVER;
      }
      return valor;
    }),
});

export type MatriculaFormValores = z.input<typeof matriculaSchema>;

/** Dados prontos para o banco: desconto já em centavos. */
export function paraDadosMatricula(dados: z.output<typeof matriculaSchema>) {
  const { descontoReais, ...resto } = dados;
  return { ...resto, descontoCentavos: Math.round(descontoReais * 100) };
}
export type DadosMatricula = ReturnType<typeof paraDadosMatricula>;

export const alterarStatusMatriculaSchema = z.object({
  matriculaId: z.uuid(),
  acao: z.enum(['pausar', 'reativar', 'cancelar']),
});
