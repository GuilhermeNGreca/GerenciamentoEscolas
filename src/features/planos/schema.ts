import { z } from 'zod';

export const PERIODICIDADES = ['mensal', 'trimestral', 'semestral', 'anual', 'pacote'] as const;
export type Periodicidade = (typeof PERIODICIDADES)[number];

const VALOR_MAXIMO_REAIS = 100_000;
const MAXIMO_DE_AULAS = 500;

/** NumberInput devolve número, ou texto vazio quando o campo está em branco. */
const numeroDoCampo = z.union([z.number(), z.string()]).transform((valor) => {
  if (typeof valor === 'number') return valor;
  const texto = valor.trim().replace(',', '.');
  return texto === '' ? null : Number(texto);
});

export const planoFormSchema = z
  .object({
    nome: z
      .string()
      .trim()
      .min(2, 'Informe o nome do plano.')
      .max(60, 'O nome pode ter no máximo 60 caracteres.'),
    valor: numeroDoCampo,
    periodicidade: z.enum(PERIODICIDADES, { error: 'Escolha a periodicidade.' }),
    quantidadeAulas: numeroDoCampo,
  })
  .superRefine((plano, ctx) => {
    if (plano.valor === null || !Number.isFinite(plano.valor)) {
      ctx.addIssue({ code: 'custom', path: ['valor'], message: 'Informe o valor.' });
    } else if (plano.valor < 0 || plano.valor > VALOR_MAXIMO_REAIS) {
      ctx.addIssue({ code: 'custom', path: ['valor'], message: 'Valor fora do permitido.' });
    }
    if (plano.periodicidade !== 'pacote') return;
    const aulas = plano.quantidadeAulas;
    if (aulas === null || !Number.isInteger(aulas) || aulas < 1 || aulas > MAXIMO_DE_AULAS) {
      ctx.addIssue({
        code: 'custom',
        path: ['quantidadeAulas'],
        message: `Informe quantas aulas tem o pacote (1 a ${MAXIMO_DE_AULAS}).`,
      });
    }
  })
  .transform((plano) => ({
    nome: plano.nome,
    valorCentavos: Math.round((plano.valor ?? 0) * 100),
    periodicidade: plano.periodicidade,
    quantidadeAulas: plano.periodicidade === 'pacote' ? plano.quantidadeAulas : null,
  }));

export type PlanoFormValores = {
  nome: string;
  valor: number | string;
  periodicidade: string | null;
  quantidadeAulas: number | string;
};
export const PLANO_FORM_VAZIO: PlanoFormValores = {
  nome: '',
  valor: '',
  periodicidade: 'mensal',
  quantidadeAulas: '',
};
export type DadosPlano = z.output<typeof planoFormSchema>;
