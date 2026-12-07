/**
 * Interface do provedor de pagamentos (Asaas ou similar). O app só conversa com esta interface;
 * a implementação real fica num arquivo próprio (ex.: asaas.ts) e é escolhida em index.ts.
 */

export type MetodoCobranca = 'pix' | 'boleto';

export type StatusCobrancaExterna = 'pendente' | 'paga' | 'vencida' | 'cancelada';

export type ClienteDePagamento = {
  nome: string;
  /** Só dígitos. */
  cpf?: string;
  email?: string;
  /** Só dígitos, com DDD. */
  telefone?: string;
};

export type NovaCobranca = {
  clienteIdExterno: string;
  /** Sempre em centavos (inteiro positivo). */
  valorCentavos: number;
  /** AAAA-MM-DD */
  vencimento: string;
  descricao: string;
  metodo: MetodoCobranca;
  /** ID da cobrança no nosso banco, para conciliar no webhook. */
  referenciaInterna: string;
};

export type CobrancaCriada = {
  idExterno: string;
  status: StatusCobrancaExterna;
  pix?: { copiaECola: string };
  boleto?: { linhaDigitavel: string; url: string };
};

export type CobrancaExterna = {
  idExterno: string;
  status: StatusCobrancaExterna;
  valorCentavos: number;
  /** ISO 8601, quando paga. */
  pagoEm: string | null;
};

/** Evento de webhook já traduzido do formato do provedor para o nosso. */
export type EventoDePagamento =
  | { tipo: 'pagamento_confirmado'; idExterno: string; pagoEm: string; metodo: MetodoCobranca }
  | { tipo: 'cobranca_vencida'; idExterno: string }
  | { tipo: 'cobranca_cancelada'; idExterno: string };

export interface ProvedorPagamentos {
  readonly nome: string;
  criarCliente(cliente: ClienteDePagamento): Promise<{ idExterno: string }>;
  criarCobranca(cobranca: NovaCobranca): Promise<CobrancaCriada>;
  consultarCobranca(idExterno: string): Promise<CobrancaExterna>;
  cancelarCobranca(idExterno: string): Promise<void>;
  readonly webhook: {
    /** Cabeçalho HTTP em que o provedor envia o token secreto do webhook. */
    cabecalhoDoToken: string;
    /** Traduz o corpo do webhook; devolve null para eventos que não nos interessam. */
    interpretarEvento(corpo: unknown): EventoDePagamento | null;
  };
}
