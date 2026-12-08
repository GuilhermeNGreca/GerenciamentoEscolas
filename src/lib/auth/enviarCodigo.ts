import { servicosDeTesteLiberados } from '@/lib/ambiente';

/**
 * Entrega do código de acesso do portal (login por telefone).
 *
 * Fluxo: o portal chama `signInWithOtp({ phone })`; o Supabase Auth gera o código e chama o hook
 * src/app/api/webhooks/auth/enviar-sms/route.ts, que repassa o código para `enviarCodigo`.
 *
 * ▶ PARA ENVIAR POR WHATSAPP: depois de plugar a API oficial da Meta em src/lib/whatsapp, devolva
 *   em `obterCanalDeCodigo()` (no lugar do erro de produção) um canal como este:
 *
 *     const canalWhatsApp: CanalDeCodigo = {
 *       nome: 'whatsapp',
 *       async enviar({ telefone, codigo }) {
 *         await obterProvedorWhatsApp().enviar({
 *           tipo: 'template', para: telefone, template: 'codigo_de_acesso',
 *           idioma: 'pt_BR', parametros: [codigo],
 *         });
 *       },
 *     };
 */

export type DestinoDoCodigo = {
  /** Telefone com DDI, só dígitos (ex.: 5535999990001). */
  telefone: string;
  codigo: string;
};

export interface CanalDeCodigo {
  readonly nome: string;
  enviar(destino: DestinoDoCodigo): Promise<void>;
}

/**
 * Só fora de produção: mostra o código no terminal do `pnpm dev` (em homologação, nos registros
 * do servidor).
 */
export const canalTerminal: CanalDeCodigo = {
  nome: 'terminal',
  async enviar({ telefone, codigo }) {
    // LGPD: o telefone nunca vai inteiro para o log.
    console.info(`\n[código de acesso] celular final ${telefone.slice(-4)} → ${codigo}\n`);
  },
};

export function obterCanalDeCodigo(): CanalDeCodigo {
  if (servicosDeTesteLiberados()) {
    return canalTerminal;
  }
  throw new Error('Nenhum canal de envio de código configurado para produção (WhatsApp pendente).');
}

export async function enviarCodigo(destino: DestinoDoCodigo): Promise<void> {
  await obterCanalDeCodigo().enviar(destino);
}
