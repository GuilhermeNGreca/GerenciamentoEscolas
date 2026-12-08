import { createHash, timingSafeEqual } from 'node:crypto';

import { and, eq, inArray } from 'drizzle-orm';

import type { Db } from '@/db/client';
import type { TxRls } from '@/db/rls';
import { cobrancas } from '@/db/schema';
import type { EventoDePagamento, ProvedorPagamentos } from '@/lib/pagamentos';

export type ResultadoAplicacao = 'atualizada' | 'ja_processada' | 'ignorada' | 'nao_encontrada';

export type RespostaWebhook = {
  status: number;
  corpo: { resultado: ResultadoAplicacao | 'evento_ignorado' } | { erro: string };
};

/** Compara tokens em tempo constante (o hash iguala os tamanhos). */
function tokensIguais(recebido: string, esperado: string): boolean {
  const a = createHash('sha256').update(recebido).digest();
  const b = createHash('sha256').update(esperado).digest();
  return timingSafeEqual(a, b);
}

/**
 * Valida o token do webhook, interpreta o corpo pelo provedor e aplica o evento.
 * Não depende do banco nem do Next, para ser testado isoladamente.
 */
export async function processarWebhookDePagamento(entrada: {
  tokenRecebido: string | null;
  tokenEsperado: string | undefined;
  corpoTexto: string;
  provedor: Pick<ProvedorPagamentos, 'webhook'>;
  aplicarEvento: (evento: EventoDePagamento) => Promise<ResultadoAplicacao>;
}): Promise<RespostaWebhook> {
  if (!entrada.tokenEsperado) {
    return { status: 500, corpo: { erro: 'Webhook de pagamentos não configurado.' } };
  }
  if (!entrada.tokenRecebido || !tokensIguais(entrada.tokenRecebido, entrada.tokenEsperado)) {
    return { status: 401, corpo: { erro: 'Token inválido.' } };
  }

  let json: unknown;
  try {
    json = JSON.parse(entrada.corpoTexto);
  } catch {
    return { status: 400, corpo: { erro: 'Corpo inválido.' } };
  }

  const evento = entrada.provedor.webhook.interpretarEvento(json);
  if (!evento) {
    // Evento que não usamos: responde 200 para o provedor não ficar reenviando.
    return { status: 200, corpo: { resultado: 'evento_ignorado' } };
  }

  return { status: 200, corpo: { resultado: await entrada.aplicarEvento(evento) } };
}

/**
 * Atualiza a cobrança a partir do evento do provedor (localizada pelo id_externo, que é único).
 * Idempotente: reenvios do mesmo evento não mudam nada. Roda no servidor, fora do RLS, porque
 * quem chama é o provedor de pagamentos (autenticado pelo token), não um usuário.
 */
export async function aplicarEventoDePagamento(
  db: Db | TxRls,
  evento: EventoDePagamento,
): Promise<ResultadoAplicacao> {
  const transicoes = {
    pagamento_confirmado: { de: ['pendente', 'atrasada'], para: 'paga' },
    cobranca_vencida: { de: ['pendente'], para: 'atrasada' },
    cobranca_cancelada: { de: ['pendente', 'atrasada'], para: 'cancelada' },
  } as const;
  const { de, para } = transicoes[evento.tipo];

  const atualizadas = await db
    .update(cobrancas)
    .set(
      evento.tipo === 'pagamento_confirmado'
        ? { status: para, pagoEm: new Date(evento.pagoEm), metodo: evento.metodo }
        : { status: para },
    )
    .where(and(eq(cobrancas.idExterno, evento.idExterno), inArray(cobrancas.status, [...de])))
    .returning({ id: cobrancas.id });

  if (atualizadas.length > 0) {
    return 'atualizada';
  }

  const [atual] = await db
    .select({ status: cobrancas.status })
    .from(cobrancas)
    .where(eq(cobrancas.idExterno, evento.idExterno))
    .limit(1);
  if (!atual) {
    return 'nao_encontrada';
  }
  return atual.status === para ? 'ja_processada' : 'ignorada';
}
