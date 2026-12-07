export type StatusFinanceiro = 'em_dia' | 'em_atraso' | 'a_vencer';

export type AlunoResumo = {
  id: string;
  nome: string;
  turma: string;
  /** Data do próximo vencimento, no formato AAAA-MM-DD. */
  vencimento: string;
  status: StatusFinanceiro;
};
