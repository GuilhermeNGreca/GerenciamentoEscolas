import { z } from 'zod';

export const emailSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email('Informe um e-mail válido.')),
});

/**
 * Celular brasileiro com DDD. Aceita máscara e +55; devolve só dígitos com DDI (ex.: 5535999990001).
 */
export const telefoneSchema = z.object({
  telefone: z
    .string()
    .transform((valor) => {
      const digitos = valor.replace(/\D/g, '');
      return digitos.length === 10 || digitos.length === 11 ? `55${digitos}` : digitos;
    })
    .refine((digitos) => /^55\d{10,11}$/.test(digitos), 'Informe o celular com DDD.'),
});

export const codigoSchema = z
  .string()
  .trim()
  .regex(/^\d{6}$/, 'O código tem 6 números.');

export const verificarCodigoEmailSchema = emailSchema.extend({
  codigo: codigoSchema,
  proxima: z.string().optional(),
});

export const verificarCodigoTelefoneSchema = telefoneSchema.extend({
  codigo: codigoSchema,
  proxima: z.string().optional(),
});
