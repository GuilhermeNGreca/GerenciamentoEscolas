import { z } from 'zod';

export const METODOS_PAGAMENTO = ['dinheiro', 'pix', 'cartao', 'boleto'] as const;
export type MetodoPagamento = (typeof METODOS_PAGAMENTO)[number];

const DATA = /^\d{4}-\d{2}-\d{2}$/;

/** Mês no formato AAAA-MM. */
export const mesSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Mês inválido.');

export const registrarPagamentoSchema = z.object({
  cobrancaId: z.uuid(),
  pagoEm: z
    .string({ error: 'Informe a data do pagamento.' })
    .regex(DATA, 'Informe a data do pagamento.'),
  metodo: z.enum(METODOS_PAGAMENTO, { error: 'Escolha a forma de pagamento.' }),
});
export type DadosPagamento = z.infer<typeof registrarPagamentoSchema>;

/** Valores do formulário: o DateInput e o Select do Mantine usam null quando vazios. */
export type PagamentoFormValores = { pagoEm: string | null; metodo: MetodoPagamento | null };

export const pagamentoFormSchema = registrarPagamentoSchema.omit({ cobrancaId: true });

export const cobrancaIdSchema = z.object({ cobrancaId: z.uuid() });

export const emitirCobrancaSchema = z.object({
  cobrancaId: z.uuid(),
  forma: z.enum(['pix', 'boleto']),
});
