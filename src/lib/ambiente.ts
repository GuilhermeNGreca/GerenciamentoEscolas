/**
 * Em que ambiente o sistema está rodando:
 * - desenvolvimento: `pnpm dev` no computador;
 * - homologacao: publicado para testes (AMBIENTE=homologacao), com pagamentos, WhatsApp e código
 *   do portal simulados e uma faixa avisando que é ambiente de testes;
 * - producao: qualquer build de produção sem AMBIENTE=homologacao. Na dúvida, é produção: os
 *   serviços simulados só rodam quando alguém liga a homologação de propósito.
 */
export type Ambiente = 'desenvolvimento' | 'homologacao' | 'producao';

export function obterAmbiente(): Ambiente {
  if (process.env.AMBIENTE === 'homologacao') return 'homologacao';
  return process.env.NODE_ENV === 'production' ? 'producao' : 'desenvolvimento';
}

/** Se os serviços simulados (pagamentos, WhatsApp, código no log) podem ser usados. */
export function servicosDeTesteLiberados(): boolean {
  return obterAmbiente() !== 'producao';
}
