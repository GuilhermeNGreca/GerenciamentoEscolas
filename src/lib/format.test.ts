import { describe, expect, it } from 'vitest';

import {
  formatarCpf,
  formatarData,
  formatarDiaSemana,
  formatarHora,
  formatarMoeda,
  formatarTelefone,
} from '@/lib/format';

// O Intl usa espaço não separável entre "R$" e o valor.
const NBSP = ' ';

describe('formatarMoeda', () => {
  it('converte centavos em reais', () => {
    expect(formatarMoeda(15000)).toBe(`R$${NBSP}150,00`);
  });

  it('usa separador de milhar e centavos', () => {
    expect(formatarMoeda(123456)).toBe(`R$${NBSP}1.234,56`);
  });

  it('formata zero e valores menores que um real', () => {
    expect(formatarMoeda(0)).toBe(`R$${NBSP}0,00`);
    expect(formatarMoeda(5)).toBe(`R$${NBSP}0,05`);
  });

  it('formata valores negativos', () => {
    expect(formatarMoeda(-2500)).toBe(`-R$${NBSP}25,00`);
  });
});

describe('formatarData', () => {
  it('converte timestamp UTC para o fuso de São Paulo', () => {
    // 02:00 UTC do dia 15 ainda é dia 14 em São Paulo (UTC-3).
    expect(formatarData('2026-03-15T02:00:00Z')).toBe('14/03/2026');
    expect(formatarData('2026-03-15T15:00:00Z')).toBe('15/03/2026');
  });

  it('respeita o deslocamento informado no ISO', () => {
    expect(formatarData('2026-12-31T23:30:00-03:00')).toBe('31/12/2026');
  });

  it('não desloca datas sem horário', () => {
    expect(formatarData('2026-03-10')).toBe('10/03/2026');
  });

  it('retorna vazio para entrada inválida', () => {
    expect(formatarData('não é data')).toBe('');
    expect(formatarData('')).toBe('');
  });
});

describe('formatarTelefone', () => {
  it('formata celular com 11 dígitos', () => {
    expect(formatarTelefone('11987654321')).toBe('(11) 98765-4321');
  });

  it('formata telefone fixo com 10 dígitos', () => {
    expect(formatarTelefone('1134567890')).toBe('(11) 3456-7890');
  });

  it('ignora caracteres não numéricos e o código do país', () => {
    expect(formatarTelefone('+55 (11) 98765-4321')).toBe('(11) 98765-4321');
    expect(formatarTelefone('5511987654321')).toBe('(11) 98765-4321');
  });

  it('devolve sem alteração quando o número não tem tamanho válido', () => {
    expect(formatarTelefone('12345')).toBe('12345');
  });
});

describe('formatarCpf', () => {
  it('aplica a máscara de CPF', () => {
    expect(formatarCpf('12345678900')).toBe('123.456.789-00');
  });

  it('aceita CPF já formatado', () => {
    expect(formatarCpf('123.456.789-00')).toBe('123.456.789-00');
  });

  it('devolve sem alteração quando não tem 11 dígitos', () => {
    expect(formatarCpf('1234')).toBe('1234');
  });
});

describe('formatarDiaSemana', () => {
  it('converte o número do dia (0 = domingo)', () => {
    expect(formatarDiaSemana(0)).toBe('Domingo');
    expect(formatarDiaSemana(3)).toBe('Quarta');
    expect(formatarDiaSemana(6)).toBe('Sábado');
    expect(formatarDiaSemana(7)).toBe('');
  });
});

describe('formatarHora', () => {
  it('remove os segundos', () => {
    expect(formatarHora('15:00:00')).toBe('15:00');
    expect(formatarHora('09:30')).toBe('09:30');
  });
});

it('formatarMes', async () => {
  const { formatarMes } = await import('./format');
  expect(formatarMes('2026-12')).toBe('dez/2026');
  expect(formatarMes('2027-01-01')).toBe('jan/2027');
});

it('formatarDataHora usa o fuso de São Paulo', async () => {
  const { formatarDataHora } = await import('./format');
  expect(formatarDataHora('2026-12-10T20:30:00.000Z')).toBe('10/12/2026 às 17:30');
});
