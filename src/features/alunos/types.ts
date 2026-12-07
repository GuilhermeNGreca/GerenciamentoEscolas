import type { SituacaoFinanceira } from '@/features/cobrancas/regras';

export type StatusFinanceiro = SituacaoFinanceira['status'];

export type AlunoResumo = {
  id: string;
  nome: string;
  /** Turmas com matrícula ativa ou pausada, separadas por vírgula. */
  turma: string | null;
  /** Vencimento mais antigo em atraso ou o próximo a vencer (AAAA-MM-DD). */
  vencimento: string | null;
  status: StatusFinanceiro;
};
