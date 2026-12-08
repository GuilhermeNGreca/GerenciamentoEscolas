import { randomUUID } from 'node:crypto';

import { servicosDeTesteLiberados } from '@/lib/ambiente';

import type { MensagemWhatsApp, ProvedorWhatsApp } from './tipos';

/**
 * Provedor de WhatsApp de mentira: não envia nada, só registra no console fora de produção.
 * LGPD: o log mostra apenas os 4 últimos dígitos do telefone, nunca o número inteiro.
 */
export type ProvedorWhatsAppFake = ProvedorWhatsApp & {
  /** Mensagens "enviadas", para conferir nos testes. */
  readonly enviadas: ReadonlyArray<MensagemWhatsApp & { idMensagem: string }>;
};

export function criarProvedorWhatsAppFake(): ProvedorWhatsAppFake {
  const enviadas: Array<MensagemWhatsApp & { idMensagem: string }> = [];

  return {
    nome: 'fake',
    enviadas,
    async enviar(mensagem) {
      if (!/^\d{12,13}$/.test(mensagem.para)) {
        throw new Error('Telefone inválido para WhatsApp (use DDI + DDD + número, só dígitos).');
      }
      const idMensagem = `wamid.fake.${randomUUID()}`;
      enviadas.push({ ...mensagem, idMensagem });

      if (servicosDeTesteLiberados()) {
        const conteudo =
          mensagem.tipo === 'texto'
            ? mensagem.texto
            : `template ${mensagem.template} (${mensagem.parametros.length} parâmetros)`;
        console.info(`[whatsapp:fake] para final ${mensagem.para.slice(-4)}: ${conteudo}`);
      }
      return { idMensagem };
    },
  };
}
