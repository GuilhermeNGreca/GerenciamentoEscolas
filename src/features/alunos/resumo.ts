import { calcularSituacaoFinanceira } from '@/features/cobrancas/regras';

import type { AlunoResumo } from './types';

type AlunoBase = { id: string; nome: string };
type MatriculaDoAluno = { alunoId: string; turma: string };
type CobrancaAbertaDoAluno = {
  alunoId: string;
  status: 'pendente' | 'paga' | 'atrasada' | 'cancelada';
  vencimento: string;
};

/** Junta alunos, matrículas e cobranças em aberto nas linhas da tabela de alunos. */
export function montarResumoAlunos(
  alunos: readonly AlunoBase[],
  matriculas: readonly MatriculaDoAluno[],
  cobrancasAbertas: readonly CobrancaAbertaDoAluno[],
  hoje: string,
): AlunoResumo[] {
  const turmasPorAluno = new Map<string, string[]>();
  for (const { alunoId, turma } of matriculas) {
    const turmas = turmasPorAluno.get(alunoId) ?? [];
    if (!turmas.includes(turma)) turmas.push(turma);
    turmasPorAluno.set(alunoId, turmas);
  }

  const cobrancasPorAluno = new Map<string, CobrancaAbertaDoAluno[]>();
  for (const cobranca of cobrancasAbertas) {
    const lista = cobrancasPorAluno.get(cobranca.alunoId) ?? [];
    lista.push(cobranca);
    cobrancasPorAluno.set(cobranca.alunoId, lista);
  }

  return alunos
    .map((aluno) => {
      const situacao = calcularSituacaoFinanceira(cobrancasPorAluno.get(aluno.id) ?? [], hoje);
      const turmas = turmasPorAluno.get(aluno.id);
      return {
        id: aluno.id,
        nome: aluno.nome,
        turma: turmas ? turmas.sort((a, b) => a.localeCompare(b, 'pt-BR')).join(', ') : null,
        vencimento: situacao.vencimento,
        status: situacao.status,
      };
    })
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}
