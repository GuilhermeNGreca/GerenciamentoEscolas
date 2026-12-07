import { db } from '@/db/client';
import {
  aplicarEventoDePagamento,
  processarWebhookDePagamento,
} from '@/features/cobrancas/webhook';
import { obterProvedorPagamentos, type ProvedorPagamentos } from '@/lib/pagamentos';

/**
 * Webhook do provedor de pagamentos. Valida o token secreto (PAGAMENTOS_WEBHOOK_TOKEN), traduz o
 * evento pelo provedor configurado e atualiza a cobrança. Hoje só o provedor fake está disponível,
 * e ele não roda em produção.
 */
export async function POST(request: Request) {
  let provedor: ProvedorPagamentos;
  try {
    provedor = obterProvedorPagamentos();
  } catch {
    return Response.json({ erro: 'Provedor de pagamentos indisponível.' }, { status: 503 });
  }

  const resposta = await processarWebhookDePagamento({
    tokenRecebido: request.headers.get(provedor.webhook.cabecalhoDoToken),
    tokenEsperado: process.env.PAGAMENTOS_WEBHOOK_TOKEN,
    corpoTexto: await request.text(),
    provedor,
    aplicarEvento: (evento) => aplicarEventoDePagamento(db, evento),
  });
  return Response.json(resposta.corpo, { status: resposta.status });
}
