import { servicosDeTesteLiberados } from '@/lib/ambiente';

import { criarProvedorFake } from './fake';
import type { ProvedorPagamentos } from './tipos';

export type * from './tipos';

let provedor: ProvedorPagamentos | null = null;

/**
 * Provedor de pagamentos configurado em PAGAMENTOS_PROVEDOR (padrão: fake).
 * Para plugar o Asaas: implemente ./asaas.ts e adicione o caso 'asaas' aqui.
 */
export function obterProvedorPagamentos(): ProvedorPagamentos {
  if (provedor) {
    return provedor;
  }
  const nome = process.env.PAGAMENTOS_PROVEDOR ?? 'fake';
  if (nome !== 'fake') {
    throw new Error(`Provedor de pagamentos desconhecido: ${nome}.`);
  }
  if (!servicosDeTesteLiberados()) {
    throw new Error('O provedor de pagamentos fake não pode ser usado em produção.');
  }
  provedor = criarProvedorFake();
  return provedor;
}

/** Se o provedor configurado é o de teste (permite simular pagamentos fora de produção). */
export function pagamentosDeTeste(): boolean {
  return (process.env.PAGAMENTOS_PROVEDOR ?? 'fake') === 'fake' && servicosDeTesteLiberados();
}
