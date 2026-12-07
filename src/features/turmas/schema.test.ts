import { describe, expect, it } from 'vitest';

import { NOVA_MODALIDADE, TURMA_FORM_VAZIA, turmaFormSchema } from '@/features/turmas/schema';

const MODALIDADE = '6a000000-0000-4000-8000-000000000001';
const PROFESSOR = '6a000000-0000-4000-8000-000000000002';

const base = {
  ...TURMA_FORM_VAZIA,
  nome: 'Ballet Baby',
  modalidadeId: MODALIDADE,
  horarios: [{ diaSemana: '1', horaInicio: '15:00', horaFim: '16:00' }],
};

function caminhos(entrada: unknown) {
  const resultado = turmaFormSchema.safeParse(entrada);
  return resultado.success ? [] : resultado.error.issues.map((issue) => issue.path.join('.'));
}

describe('turmaFormSchema', () => {
  it('converte os campos do formulário', () => {
    expect(
      turmaFormSchema.parse({ ...base, professorId: PROFESSOR, capacidade: 12, faixaEtariaMin: 3 }),
    ).toEqual({
      nome: 'Ballet Baby',
      professorId: PROFESSOR,
      capacidade: 12,
      faixaEtariaMin: 3,
      faixaEtariaMax: null,
      horarios: [{ diaSemana: 1, horaInicio: '15:00', horaFim: '16:00' }],
      modalidade: { modo: 'existente', id: MODALIDADE },
    });
  });

  it('modalidade nova exige o nome', () => {
    expect(caminhos({ ...base, modalidadeId: NOVA_MODALIDADE })).toEqual(['modalidadeNova']);
    expect(
      turmaFormSchema.parse({ ...base, modalidadeId: NOVA_MODALIDADE, modalidadeNova: ' Pilates ' })
        .modalidade,
    ).toEqual({ modo: 'nova', nome: 'Pilates' });
  });

  it('exige modalidade e valida capacidade e faixa etária', () => {
    expect(caminhos({ ...base, modalidadeId: null })).toEqual(['modalidadeId']);
    expect(caminhos({ ...base, capacidade: 0 })).toEqual(['capacidade']);
    expect(caminhos({ ...base, faixaEtariaMin: 10, faixaEtariaMax: 8 })).toEqual([
      'faixaEtariaMax',
    ]);
  });

  it('valida cada horário e aponta sobreposições', () => {
    expect(
      caminhos({
        ...base,
        horarios: [
          { diaSemana: null, horaInicio: '15:00', horaFim: '16:00' },
          { diaSemana: '2', horaInicio: '16:00', horaFim: '15:00' },
          { diaSemana: '3', horaInicio: '25:00', horaFim: '16:00' },
        ],
      }),
    ).toEqual(['horarios.0.diaSemana', 'horarios.1.horaFim', 'horarios.2.horaInicio']);

    expect(
      caminhos({
        ...base,
        horarios: [
          { diaSemana: '1', horaInicio: '15:00', horaFim: '16:00' },
          { diaSemana: '1', horaInicio: '15:30', horaFim: '16:30' },
        ],
      }),
    ).toEqual(['horarios.1.horaInicio']);
  });

  it('turma sem horários é permitida', () => {
    expect(turmaFormSchema.safeParse({ ...base, horarios: [] }).success).toBe(true);
  });
});
