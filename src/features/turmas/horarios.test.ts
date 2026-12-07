import { describe, expect, it } from 'vitest';

import {
  conflitosDoProfessor,
  formatarHorarios,
  indicesSobrepostos,
  seSobrepoem,
} from '@/features/turmas/horarios';

const h = (diaSemana: number, horaInicio: string, horaFim: string) => ({
  diaSemana,
  horaInicio,
  horaFim,
});

describe('seSobrepoem', () => {
  it('mesmo dia com intervalos que se cruzam', () => {
    expect(seSobrepoem(h(1, '15:00', '16:00'), h(1, '15:30', '16:30'))).toBe(true);
    expect(seSobrepoem(h(1, '15:00', '16:00'), h(1, '14:00', '17:00'))).toBe(true);
  });

  it('encostar no fim não é sobrepor; dias diferentes também não', () => {
    expect(seSobrepoem(h(1, '15:00', '16:00'), h(1, '16:00', '17:00'))).toBe(false);
    expect(seSobrepoem(h(1, '15:00', '16:00'), h(2, '15:00', '16:00'))).toBe(false);
  });

  it('aceita horas do banco com segundos', () => {
    expect(seSobrepoem(h(3, '15:00:00', '16:00:00'), h(3, '15:30', '15:45'))).toBe(true);
  });
});

it('indicesSobrepostos aponta só o horário repetido, não o primeiro', () => {
  expect(
    indicesSobrepostos([h(1, '15:00', '16:00'), h(3, '15:00', '16:00'), h(1, '15:30', '16:30')]),
  ).toEqual([2]);
});

it('conflitosDoProfessor considera só o mesmo professor e ignora a própria turma', () => {
  const outras = [
    { ...h(1, '15:00', '16:00'), turmaId: 't1', turmaNome: 'Ballet Infantil', professorId: 'p1' },
    { ...h(3, '15:00', '16:00'), turmaId: 't1', turmaNome: 'Ballet Infantil', professorId: 'p1' },
    { ...h(1, '15:00', '16:00'), turmaId: 't2', turmaNome: 'Futebol', professorId: 'p2' },
  ];
  const novos = [h(1, '15:30', '16:30'), h(3, '15:30', '16:30')];
  expect(conflitosDoProfessor(novos, 'p1', outras)).toEqual(['Ballet Infantil']);
  expect(conflitosDoProfessor(novos, 'p1', outras, 't1')).toEqual([]);
  expect(conflitosDoProfessor(novos, null, outras)).toEqual([]);
});

describe('formatarHorarios', () => {
  it('agrupa os dias com a mesma faixa', () => {
    expect(formatarHorarios([h(3, '15:00:00', '16:00:00'), h(1, '15:00:00', '16:00:00')])).toBe(
      'Seg e Qua, 15:00 às 16:00',
    );
  });

  it('separa faixas diferentes e lista três dias com vírgula', () => {
    expect(
      formatarHorarios([
        h(1, '18:00', '19:00'),
        h(3, '18:00', '19:00'),
        h(5, '18:00', '19:00'),
        h(6, '09:00', '10:30'),
      ]),
    ).toBe('Seg, Qua e Sex, 18:00 às 19:00 · Sáb, 09:00 às 10:30');
  });

  it('turma sem horários', () => {
    expect(formatarHorarios([])).toBe('Sem horário definido');
  });
});

it('formatarFaixaEtaria e formatarOcupacao', async () => {
  const { formatarFaixaEtaria, formatarOcupacao } = await import('@/features/turmas/horarios');
  expect(formatarFaixaEtaria(3, 6)).toBe('3 a 6 anos');
  expect(formatarFaixaEtaria(18, null)).toBe('A partir de 18 anos');
  expect(formatarFaixaEtaria(null, 10)).toBe('Até 10 anos');
  expect(formatarFaixaEtaria(null, null)).toBeNull();
  expect(formatarOcupacao(12, 15)).toBe('12/15 vagas');
  expect(formatarOcupacao(1, null)).toBe('1 aluno');
});
