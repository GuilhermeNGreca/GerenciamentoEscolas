import { createHmac, timingSafeEqual } from 'node:crypto';

/** Tolerância de relógio para o timestamp do webhook (padrão Standard Webhooks). */
const TOLERANCIA_SEGUNDOS = 5 * 60;

type DadosAssinatura = {
  id: string | null;
  timestamp: string | null;
  assinatura: string | null;
  corpo: string;
  /** Segredo no formato `v1,whsec_<base64>`, como o Supabase gera. */
  segredo: string;
  agoraEmMs?: number;
};

/**
 * Valida a assinatura de webhooks no padrão Standard Webhooks, usado pelos hooks HTTP do
 * Supabase Auth (cabeçalhos webhook-id, webhook-timestamp e webhook-signature).
 */
export function verificarAssinaturaWebhook({
  id,
  timestamp,
  assinatura,
  corpo,
  segredo,
  agoraEmMs = Date.now(),
}: DadosAssinatura): boolean {
  if (!id || !timestamp || !assinatura) {
    return false;
  }
  const segundos = Number(timestamp);
  if (!Number.isInteger(segundos) || Math.abs(agoraEmMs / 1000 - segundos) > TOLERANCIA_SEGUNDOS) {
    return false;
  }

  const chave = Buffer.from(segredo.replace(/^v1,/, '').replace(/^whsec_/, ''), 'base64');
  const esperada = createHmac('sha256', chave).update(`${id}.${timestamp}.${corpo}`).digest();

  return assinatura.split(' ').some((parte) => {
    const [versao, valor] = parte.split(',');
    if (versao !== 'v1' || !valor) {
      return false;
    }
    const recebida = Buffer.from(valor, 'base64');
    return recebida.length === esperada.length && timingSafeEqual(recebida, esperada);
  });
}
