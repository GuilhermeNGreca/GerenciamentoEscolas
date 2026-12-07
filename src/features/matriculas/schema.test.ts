import { describe, expect, it } from 'vitest';

import { matriculaSchema, paraDadosMatricula } from '@/features/matriculas/schema';

const base = {
  turmaId: '6a000000-0000-4000-8000-000000000001',
  planoId: '6a000000-0000-4000-8000-000000000002',
  diaVencimento: 10,
  descontoReais: 15.5,
  dataInicio: '2026-12-07',
};

describe('matriculaSchema', () => {
  it('converte o desconto de reais para centavos', () => {
    expect(paraDadosMatricula(matriculaSchema.parse(base))).toEqual({
      turmaId: base.turmaId,
      planoId: base.planoId,
      diaVencimento: 10,
      descontoCentavos: 1550,
      dataInicio: '2026-12-07',
    });
  });

  it('desconto vazio vira zero e o dia aceita texto do campo numérico', () => {
    const dados = paraDadosMatricula(
      matriculaSchema.parse({ ...base, descontoReais: '', diaVencimento: '5' }),
    );
    expect(dados.descontoCentavos).toBe(0);
    expect(dados.diaVencimento).toBe(5);
  });

  it('evita erro de arredondamento de ponto flutuante', () => {
    expect(
      paraDadosMatricula(matriculaSchema.parse({ ...base, descontoReais: 0.29 })).descontoCentavos,
    ).toBe(29);
  });

  it('recusa vencimento fora de 1 a 28, desconto negativo e campos vazios', () => {
    for (const dia of [0, 29, 31, 10.5, '']) {
      expect(matriculaSchema.safeParse({ ...base, diaVencimento: dia }).success).toBe(false);
    }
    expect(matriculaSchema.safeParse({ ...base, descontoReais: -1 }).success).toBe(false);
    expect(matriculaSchema.safeParse({ ...base, turmaId: '' }).success).toBe(false);
    expect(matriculaSchema.safeParse({ ...base, dataInicio: null }).success).toBe(false);
  });
});
