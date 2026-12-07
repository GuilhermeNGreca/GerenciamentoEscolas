import { describe, expect, it } from 'vitest';

import { celularParaAuth, cpfValido, normalizarCelular } from '@/lib/validacao';

describe('cpfValido', () => {
  it('aceita CPFs com dígitos verificadores corretos, com ou sem máscara', () => {
    expect(cpfValido('529.982.247-25')).toBe(true);
    expect(cpfValido('52998224725')).toBe(true);
    expect(cpfValido('111.444.777-35')).toBe(true);
  });

  it('recusa dígito verificador errado, tamanho errado e sequências repetidas', () => {
    expect(cpfValido('529.982.247-26')).toBe(false);
    expect(cpfValido('5299822472')).toBe(false);
    expect(cpfValido('111.111.111-11')).toBe(false);
    expect(cpfValido('')).toBe(false);
  });
});

describe('normalizarCelular', () => {
  it('devolve 11 dígitos a partir de vários formatos', () => {
    expect(normalizarCelular('(35) 91234-0001')).toBe('35912340001');
    expect(normalizarCelular('35912340001')).toBe('35912340001');
    expect(normalizarCelular('+55 35 91234-0001')).toBe('35912340001');
  });

  it('recusa fixo, número sem DDD e DDD inválido', () => {
    expect(normalizarCelular('(35) 3421-0001')).toBeNull();
    expect(normalizarCelular('91234-0001')).toBeNull();
    expect(normalizarCelular('(05) 91234-0001')).toBeNull();
    expect(normalizarCelular('')).toBeNull();
  });
});

it('celularParaAuth acrescenta o DDI 55', () => {
  expect(celularParaAuth('35912340001')).toBe('5535912340001');
});
