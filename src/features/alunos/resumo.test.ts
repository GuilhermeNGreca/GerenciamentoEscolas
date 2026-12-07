import { describe, expect, it } from 'vitest';

import { montarResumoAlunos } from '@/features/alunos/resumo';

describe('montarResumoAlunos', () => {
  const hoje = '2026-12-07';

  it('junta turmas e situação financeira e ordena por nome', () => {
    const resultado = montarResumoAlunos(
      [
        { id: 'b', nome: 'Érica' },
        { id: 'a', nome: 'Ana' },
        { id: 'c', nome: 'Bruno' },
      ],
      [
        { alunoId: 'a', turma: 'Jazz' },
        { alunoId: 'a', turma: 'Ballet' },
        { alunoId: 'b', turma: 'Futebol' },
      ],
      [
        { alunoId: 'a', status: 'atrasada', vencimento: '2026-11-10' },
        { alunoId: 'b', status: 'pendente', vencimento: '2026-12-10' },
      ],
      hoje,
    );

    expect(resultado).toEqual([
      {
        id: 'a',
        nome: 'Ana',
        turma: 'Ballet, Jazz',
        vencimento: '2026-11-10',
        status: 'em_atraso',
      },
      { id: 'c', nome: 'Bruno', turma: null, vencimento: null, status: 'em_dia' },
      { id: 'b', nome: 'Érica', turma: 'Futebol', vencimento: '2026-12-10', status: 'a_vencer' },
    ]);
  });
});
