import { describe, expect, it, vi } from 'vitest';

import { processarWebhookDePagamento } from '@/features/cobrancas/webhook';
import { criarProvedorFake } from '@/lib/pagamentos/fake';

const provedor = criarProvedorFake();
const corpoValido = JSON.stringify({
  evento: 'pagamento_confirmado',
  idExterno: 'pay_fake_1',
  pagoEm: '2026-12-08T13:00:00.000Z',
  metodo: 'pix',
});

function processar(tokenRecebido: string | null, corpoTexto = corpoValido) {
  const aplicarEvento = vi.fn().mockResolvedValue('atualizada');
  const resposta = processarWebhookDePagamento({
    tokenRecebido,
    tokenEsperado: 'segredo-do-webhook',
    corpoTexto,
    provedor,
    aplicarEvento,
  });
  return { resposta, aplicarEvento };
}

describe('processarWebhookDePagamento', () => {
  it('aplica o evento quando o token confere', async () => {
    const { resposta, aplicarEvento } = processar('segredo-do-webhook');
    expect(await resposta).toEqual({ status: 200, corpo: { resultado: 'atualizada' } });
    expect(aplicarEvento).toHaveBeenCalledWith({
      tipo: 'pagamento_confirmado',
      idExterno: 'pay_fake_1',
      pagoEm: '2026-12-08T13:00:00.000Z',
      metodo: 'pix',
    });
  });

  it('recusa token ausente ou errado sem aplicar nada', async () => {
    for (const token of [null, '', 'segredo-errado', 'segredo-do-webhook-com-sufixo']) {
      const { resposta, aplicarEvento } = processar(token);
      expect((await resposta).status).toBe(401);
      expect(aplicarEvento).not.toHaveBeenCalled();
    }
  });

  it('recusa quando o token do servidor não está configurado', async () => {
    const aplicarEvento = vi.fn();
    const resposta = await processarWebhookDePagamento({
      tokenRecebido: 'qualquer',
      tokenEsperado: undefined,
      corpoTexto: corpoValido,
      provedor,
      aplicarEvento,
    });
    expect(resposta.status).toBe(500);
    expect(aplicarEvento).not.toHaveBeenCalled();
  });

  it('recusa JSON inválido', async () => {
    const { resposta, aplicarEvento } = processar('segredo-do-webhook', '{não é json');
    expect((await resposta).status).toBe(400);
    expect(aplicarEvento).not.toHaveBeenCalled();
  });

  it('ignora eventos que não usamos, com 200 para o provedor não reenviar', async () => {
    const { resposta, aplicarEvento } = processar(
      'segredo-do-webhook',
      JSON.stringify({ evento: 'cliente_atualizado', idExterno: 'x' }),
    );
    expect(await resposta).toEqual({ status: 200, corpo: { resultado: 'evento_ignorado' } });
    expect(aplicarEvento).not.toHaveBeenCalled();
  });
});
