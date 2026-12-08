import { describe, expect, it } from 'vitest';

import {
  calcularFrequencia,
  datasDeAulaRecentes,
  diaDaSemana,
  motivoParaBloquearChamada,
  somarDias,
  temAulaNoDia,
} from './regras';
import { salvarChamadaSchema } from './schema';

// 2026-12-08 é uma terça-feira.
const HOJE = '2026-12-08';

describe('datas de aula', () => {
  it('dia da semana e soma de dias sem erro de fuso', () => {
    expect(diaDaSemana(HOJE)).toBe(2);
    expect(somarDias(HOJE, -8)).toBe('2026-11-30');
    expect(somarDias('2026-12-31', 1)).toBe('2027-01-01');
  });

  it('lista as últimas aulas da grade, hoje incluído', () => {
    // Segunda e quarta.
    expect(datasDeAulaRecentes([1, 3], HOJE, 4)).toEqual([
      '2026-12-07',
      '2026-12-02',
      '2026-11-30',
      '2026-11-25',
    ]);
    expect(datasDeAulaRecentes([2], HOJE, 2)).toEqual(['2026-12-08', '2026-12-01']);
    expect(datasDeAulaRecentes([], HOJE)).toEqual([]);
  });

  it('temAulaNoDia', () => {
    expect(temAulaNoDia([1, 3], '2026-12-07')).toBe(true);
    expect(temAulaNoDia([1, 3], HOJE)).toBe(false);
  });
});

describe('motivoParaBloquearChamada', () => {
  it('ninguém faz chamada do futuro', () => {
    expect(motivoParaBloquearChamada('dono', '2026-12-09', HOJE)).toMatch(/futura/);
  });

  it('professor vai até 7 dias para trás; a gestão, qualquer data passada', () => {
    expect(motivoParaBloquearChamada('professor', '2026-12-01', HOJE)).toBeNull();
    expect(motivoParaBloquearChamada('professor', '2026-11-30', HOJE)).toMatch(/7 dias/);
    expect(motivoParaBloquearChamada('gestor', '2026-01-10', HOJE)).toBeNull();
  });
});

describe('calcularFrequencia', () => {
  it('conta presenças, faltas e percentual', () => {
    expect(
      calcularFrequencia([{ presente: true }, { presente: true }, { presente: false }]),
    ).toEqual({ aulas: 3, presencas: 2, faltas: 1, percentual: 67 });
    expect(calcularFrequencia([]).percentual).toBeNull();
  });
});

describe('salvarChamadaSchema', () => {
  const aluno = '7b0b6e3e-6b8e-4a1f-9c55-6d1f2b3c4d5e';
  const turma = '1c3a9f2e-0d4b-4e7a-8b6c-2f5e9a1d3c7b';
  it('recusa chamada vazia e aluno repetido', () => {
    expect(
      salvarChamadaSchema.safeParse({ turmaId: turma, data: HOJE, presencas: [] }).success,
    ).toBe(false);
    const repetido = [
      { alunoId: aluno, presente: true },
      { alunoId: aluno, presente: false },
    ];
    expect(
      salvarChamadaSchema.safeParse({ turmaId: turma, data: HOJE, presencas: repetido }).success,
    ).toBe(false);
  });
});

it('rotuloDaAula', async () => {
  const { rotuloDaAula } = await import('./regras');
  expect(rotuloDaAula('2026-12-07')).toBe('Seg 07/12');
});
