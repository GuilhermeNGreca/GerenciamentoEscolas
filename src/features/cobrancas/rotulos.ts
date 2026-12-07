import type { MetodoPagamento } from './schema';
import type { SituacaoCobranca } from './types';

export const SITUACOES: Record<SituacaoCobranca, { rotulo: string; cor: string }> = {
  pendente: { rotulo: 'A vencer', cor: 'yellow' },
  atrasada: { rotulo: 'Atrasada', cor: 'red' },
  paga: { rotulo: 'Paga', cor: 'green' },
  cancelada: { rotulo: 'Cancelada', cor: 'gray' },
};

export const METODOS: Record<MetodoPagamento, string> = {
  dinheiro: 'Dinheiro',
  pix: 'Pix',
  cartao: 'Cartão',
  boleto: 'Boleto',
};
