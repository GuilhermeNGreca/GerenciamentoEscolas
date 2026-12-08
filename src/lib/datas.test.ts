import { describe, expect, it } from 'vitest';

import { calcularIdade, diasEntre, hojeEmSaoPaulo, intervaloDoMesEmSaoPaulo } from '@/lib/datas';

describe('hojeEmSaoPaulo', () => {
  it('usa o dia de São Paulo, não o de UTC', () => {
    // 01:00 UTC do dia 1º ainda é dia 31 em São Paulo.
    expect(hojeEmSaoPaulo(new Date('2027-01-01T01:00:00Z'))).toBe('2026-12-31');
    expect(hojeEmSaoPaulo(new Date('2026-12-07T15:00:00Z'))).toBe('2026-12-07');
  });
});

describe('intervaloDoMesEmSaoPaulo', () => {
  it('começa à meia-noite do dia 1º em São Paulo (03:00 UTC)', () => {
    const { inicio, fim } = intervaloDoMesEmSaoPaulo(new Date('2026-12-07T15:00:00Z'));
    expect(inicio.toISOString()).toBe('2026-12-01T03:00:00.000Z');
    expect(fim.toISOString()).toBe('2027-01-01T03:00:00.000Z');
  });

  it('considera o mês de São Paulo na virada do mês', () => {
    const { inicio } = intervaloDoMesEmSaoPaulo(new Date('2027-01-01T01:00:00Z'));
    expect(inicio.toISOString()).toBe('2026-12-01T03:00:00.000Z');
  });
});

describe('diasEntre', () => {
  it('conta os dias entre datas', () => {
    expect(diasEntre('2026-12-07', '2026-12-14')).toBe(7);
    expect(diasEntre('2026-12-07', '2026-12-07')).toBe(0);
    expect(diasEntre('2026-12-07', '2026-12-01')).toBe(-6);
  });
});

describe('calcularIdade', () => {
  it('conta só aniversários completos', () => {
    expect(calcularIdade('2016-04-10', '2026-04-09')).toBe(9);
    expect(calcularIdade('2016-04-10', '2026-04-10')).toBe(10);
    expect(calcularIdade('2016-12-31', '2026-12-07')).toBe(9);
  });
});

it('lerDataDigitada aceita DD/MM/AAAA e recusa datas inexistentes', async () => {
  const { lerDataDigitada } = await import('./datas');
  expect(lerDataDigitada('08/12/2026')).toBe('2026-12-08');
  expect(lerDataDigitada(' 8/1/2027 ')).toBe('2027-01-08');
  expect(lerDataDigitada('29/02/2028')).toBe('2028-02-29');
  expect(lerDataDigitada('31/02/2026')).toBeNull();
  expect(lerDataDigitada('2026-12-08')).toBeNull();
  expect(lerDataDigitada('')).toBeNull();
});

it('ehDataValida', async () => {
  const { ehDataValida } = await import('./datas');
  expect(ehDataValida('2026-12-08')).toBe(true);
  expect(ehDataValida('2026-02-31')).toBe(false);
  expect(ehDataValida('08/12/2026')).toBe(false);
});
