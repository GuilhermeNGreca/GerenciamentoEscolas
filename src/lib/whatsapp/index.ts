import { servicosDeTesteLiberados } from '@/lib/ambiente';

import { criarProvedorWhatsAppFake } from './fake';
import type { ProvedorWhatsApp } from './tipos';

export type * from './tipos';

let provedor: ProvedorWhatsApp | null = null;

/**
 * Provedor de WhatsApp configurado em WHATSAPP_PROVEDOR (padrão: fake).
 *
 * ▶ PARA PLUGAR A API OFICIAL DA META (WhatsApp Cloud API):
 *   1. Crie ./meta.ts com `criarProvedorMeta(): ProvedorWhatsApp`, que faz
 *      POST https://graph.facebook.com/<versão>/<WHATSAPP_PHONE_NUMBER_ID>/messages
 *      com `Authorization: Bearer <WHATSAPP_ACCESS_TOKEN>`.
 *   2. Coloque WHATSAPP_ACCESS_TOKEN e WHATSAPP_PHONE_NUMBER_ID no .env.local (nunca no código).
 *   3. Aprove na Meta os templates em pt_BR (código de acesso, lembrete de mensalidade).
 *   4. Adicione o caso 'meta' abaixo.
 */
export function obterProvedorWhatsApp(): ProvedorWhatsApp {
  if (provedor) {
    return provedor;
  }
  const nome = process.env.WHATSAPP_PROVEDOR ?? 'fake';
  if (nome !== 'fake') {
    throw new Error(`Provedor de WhatsApp desconhecido: ${nome}.`);
  }
  if (!servicosDeTesteLiberados()) {
    throw new Error('O provedor de WhatsApp fake não pode ser usado em produção.');
  }
  provedor = criarProvedorWhatsAppFake();
  return provedor;
}
