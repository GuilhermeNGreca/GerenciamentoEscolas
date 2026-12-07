import type { MetodoPagamento } from './schema';

export type SituacaoCobranca = 'paga' | 'pendente' | 'atrasada' | 'cancelada';

export type CobrancaDoPainel = {
  id: string;
  alunoId: string;
  alunoNome: string;
  descricao: string;
  valorCentavos: number;
  /** AAAA-MM-DD */
  vencimento: string;
  situacao: SituacaoCobranca;
  /** ISO (UTC), quando paga. */
  pagoEm: string | null;
  metodo: MetodoPagamento | null;
  /** Só baixas feitas no painel podem ser desfeitas; as confirmadas pelo provedor, não. */
  podeDesfazer: boolean;
};

export type ResumoDoMes = {
  previstoCentavos: number;
  recebidoCentavos: number;
  emAbertoCentavos: number;
  emAtrasoCentavos: number;
};
