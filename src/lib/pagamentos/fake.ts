import { randomUUID } from 'node:crypto';

import { z } from 'zod';

import { servicosDeTesteLiberados } from '@/lib/ambiente';

import { gerarPixCopiaEColaFake } from './pixFake';
import type {
  CobrancaCriada,
  CobrancaExterna,
  EventoDePagamento,
  MetodoCobranca,
  ProvedorPagamentos,
} from './tipos';

/**
 * Provedor de pagamentos de mentira, para desenvolvimento e testes. Guarda tudo em memória e
 * registra no console (só fora de produção, sem dados pessoais). Nunca chama APIs reais.
 */

type CobrancaFake = CobrancaExterna & { metodo: MetodoCobranca };

const eventoFakeSchema = z.discriminatedUnion('evento', [
  z.object({
    evento: z.literal('pagamento_confirmado'),
    idExterno: z.string().min(1),
    pagoEm: z.iso.datetime({ offset: true }),
    metodo: z.enum(['pix', 'boleto']),
  }),
  z.object({ evento: z.literal('cobranca_vencida'), idExterno: z.string().min(1) }),
  z.object({ evento: z.literal('cobranca_cancelada'), idExterno: z.string().min(1) }),
]);

/** Corpo que o provedor fake "envia" ao nosso webhook. */
export type CorpoWebhookFake = z.input<typeof eventoFakeSchema>;

function registrar(acao: string, dados: Record<string, unknown>) {
  if (servicosDeTesteLiberados()) {
    console.info(`[pagamentos:fake] ${acao}`, dados);
  }
}

export type ProvedorPagamentosFake = ProvedorPagamentos & {
  /** Simula a confirmação do pagamento e devolve o corpo do webhook correspondente. */
  simularPagamento(idExterno: string, pagoEm?: Date): CorpoWebhookFake;
};

export function criarProvedorFake(): ProvedorPagamentosFake {
  const cobrancas = new Map<string, CobrancaFake>();

  function obter(idExterno: string): CobrancaFake {
    const cobranca = cobrancas.get(idExterno);
    if (!cobranca) {
      throw new Error('Cobrança não encontrada no provedor.');
    }
    return cobranca;
  }

  return {
    nome: 'fake',

    async criarCliente() {
      const idExterno = `cus_fake_${randomUUID()}`;
      registrar('criarCliente', { idExterno });
      return { idExterno };
    },

    async criarCobranca(nova): Promise<CobrancaCriada> {
      if (!Number.isInteger(nova.valorCentavos) || nova.valorCentavos <= 0) {
        throw new Error(
          'O valor da cobrança deve ser um número inteiro de centavos maior que zero.',
        );
      }
      const idExterno = `pay_fake_${randomUUID()}`;
      cobrancas.set(idExterno, {
        idExterno,
        status: 'pendente',
        valorCentavos: nova.valorCentavos,
        pagoEm: null,
        metodo: nova.metodo,
      });
      registrar('criarCobranca', {
        idExterno,
        metodo: nova.metodo,
        valorCentavos: nova.valorCentavos,
        vencimento: nova.vencimento,
      });

      if (nova.metodo === 'pix') {
        return {
          idExterno,
          status: 'pendente',
          pix: { copiaECola: gerarPixCopiaEColaFake(nova.valorCentavos, idExterno) },
        };
      }
      return {
        idExterno,
        status: 'pendente',
        boleto: {
          linhaDigitavel: '00190.00009 00000.000000 00000.000000 0 00000000000000',
          url: `https://pagamentos.invalido/boleto/${idExterno}`,
        },
      };
    },

    async consultarCobranca(idExterno) {
      const { metodo: _metodo, ...cobranca } = obter(idExterno);
      return cobranca;
    },

    async cancelarCobranca(idExterno) {
      const cobranca = cobrancas.get(idExterno);
      // A memória some quando o servidor de desenvolvimento recarrega: trata como já cancelada.
      if (!cobranca) {
        registrar('cancelarCobranca (desconhecida)', { idExterno });
        return;
      }
      if (cobranca.status === 'paga') {
        throw new Error('Não é possível cancelar uma cobrança já paga.');
      }
      cobranca.status = 'cancelada';
      registrar('cancelarCobranca', { idExterno });
    },

    simularPagamento(idExterno, pagoEm = new Date()) {
      const cobranca = obter(idExterno);
      cobranca.status = 'paga';
      cobranca.pagoEm = pagoEm.toISOString();
      registrar('simularPagamento', { idExterno });
      return {
        evento: 'pagamento_confirmado',
        idExterno,
        pagoEm: cobranca.pagoEm,
        metodo: cobranca.metodo,
      };
    },

    webhook: {
      cabecalhoDoToken: 'x-webhook-token',
      interpretarEvento(corpo): EventoDePagamento | null {
        const dados = eventoFakeSchema.safeParse(corpo);
        if (!dados.success) {
          return null;
        }
        const evento = dados.data;
        switch (evento.evento) {
          case 'pagamento_confirmado':
            return {
              tipo: 'pagamento_confirmado',
              idExterno: evento.idExterno,
              pagoEm: evento.pagoEm,
              metodo: evento.metodo,
            };
          case 'cobranca_vencida':
            return { tipo: 'cobranca_vencida', idExterno: evento.idExterno };
          case 'cobranca_cancelada':
            return { tipo: 'cobranca_cancelada', idExterno: evento.idExterno };
        }
      },
    },
  };
}
