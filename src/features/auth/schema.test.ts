import { describe, expect, it } from 'vitest';

import { codigoSchema, emailSchema, telefoneSchema } from '@/features/auth/schema';

describe('telefoneSchema', () => {
  it('normaliza celular com máscara para dígitos com DDI 55', () => {
    expect(telefoneSchema.parse({ telefone: '(35) 99999-0001' }).telefone).toBe('5535999990001');
    expect(telefoneSchema.parse({ telefone: '+55 35 99999-0001' }).telefone).toBe('5535999990001');
  });

  it('aceita fixo com 10 dígitos', () => {
    expect(telefoneSchema.parse({ telefone: '3534567890' }).telefone).toBe('553534567890');
  });

  it('recusa números sem DDD', () => {
    expect(telefoneSchema.safeParse({ telefone: '99999-0001' }).success).toBe(false);
  });
});

describe('emailSchema', () => {
  it('normaliza espaços e maiúsculas', () => {
    expect(emailSchema.parse({ email: '  Dono@EscolaGinga.test ' }).email).toBe(
      'dono@escolaginga.test',
    );
  });

  it('recusa e-mail inválido', () => {
    expect(emailSchema.safeParse({ email: 'dono@' }).success).toBe(false);
  });
});

describe('codigoSchema', () => {
  it('aceita só 6 dígitos', () => {
    expect(codigoSchema.safeParse('123456').success).toBe(true);
    expect(codigoSchema.safeParse('12345').success).toBe(false);
    expect(codigoSchema.safeParse('12a456').success).toBe(false);
  });
});
