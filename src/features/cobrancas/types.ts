import type { MetodoPagamento } from './schema';

/** Pix ou boleto emitido no provedor, com o que é preciso para pagar. */
export type EmissaoDaCobranca = {
  forma: 'pix' | 'boleto';
  pixCopiaECola: string | null;
  boletoUrl: string | null;
  boletoLinhaDigitavel: string | null;
};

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
  /** Só nas cobranças em aberto. */
  emissao: EmissaoDaCobranca | null;
  /** ISO (UTC) do último lembrete por WhatsApp. */
  ultimoLembreteEm: string | null;
};

export type ResumoDoMes = {
  previstoCentavos: number;
  recebidoCentavos: number;
  emAbertoCentavos: number;
  emAtrasoCentavos: number;
};
