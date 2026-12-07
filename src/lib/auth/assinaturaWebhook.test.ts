import { createHmac } from 'node:crypto';

import { describe, expect, it } from 'vitest';

import { verificarAssinaturaWebhook } from '@/lib/auth/assinaturaWebhook';

const chave = Buffer.from('chave-de-teste-com-32-bytes-12345');
const segredo = `v1,whsec_${chave.toString('base64')}`;
const agora = 1_800_000_000_000;
const timestamp = String(agora / 1000);
const corpo = '{"user":{"phone":"5535999990001"},"sms":{"otp":"123456"}}';

function assinar(id: string, ts: string, conteudo: string, chaveUsada = chave) {
  return `v1,${createHmac('sha256', chaveUsada).update(`${id}.${ts}.${conteudo}`).digest('base64')}`;
}

describe('verificarAssinaturaWebhook', () => {
  it('aceita uma assinatura válida', () => {
    const assinatura = assinar('msg_1', timestamp, corpo);
    expect(
      verificarAssinaturaWebhook({
        id: 'msg_1',
        timestamp,
        assinatura,
        corpo,
        segredo,
        agoraEmMs: agora,
      }),
    ).toBe(true);
  });

  it('aceita quando uma das assinaturas da lista é válida', () => {
    const assinatura = `v1,aW52YWxpZGE= ${assinar('msg_1', timestamp, corpo)}`;
    expect(
      verificarAssinaturaWebhook({
        id: 'msg_1',
        timestamp,
        assinatura,
        corpo,
        segredo,
        agoraEmMs: agora,
      }),
    ).toBe(true);
  });

  it('recusa corpo alterado', () => {
    const assinatura = assinar('msg_1', timestamp, corpo);
    expect(
      verificarAssinaturaWebhook({
        id: 'msg_1',
        timestamp,
        assinatura,
        corpo: corpo.replace('123456', '000000'),
        segredo,
        agoraEmMs: agora,
      }),
    ).toBe(false);
  });

  it('recusa assinatura feita com outro segredo', () => {
    const assinatura = assinar('msg_1', timestamp, corpo, Buffer.from('outra-chave'));
    expect(
      verificarAssinaturaWebhook({
        id: 'msg_1',
        timestamp,
        assinatura,
        corpo,
        segredo,
        agoraEmMs: agora,
      }),
    ).toBe(false);
  });

  it('recusa timestamp fora da tolerância de 5 minutos', () => {
    const antigo = String(agora / 1000 - 301);
    const assinatura = assinar('msg_1', antigo, corpo);
    expect(
      verificarAssinaturaWebhook({
        id: 'msg_1',
        timestamp: antigo,
        assinatura,
        corpo,
        segredo,
        agoraEmMs: agora,
      }),
    ).toBe(false);
  });

  it('recusa quando faltam cabeçalhos', () => {
    expect(
      verificarAssinaturaWebhook({
        id: null,
        timestamp,
        assinatura: 'v1,abc',
        corpo,
        segredo,
        agoraEmMs: agora,
      }),
    ).toBe(false);
  });
});
