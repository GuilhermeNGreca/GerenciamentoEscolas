import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { criarProvedorWhatsAppFake } from '@/lib/whatsapp/fake';

describe('provedor de WhatsApp fake', () => {
  beforeEach(() => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('guarda a mensagem enviada e devolve um id', async () => {
    const provedor = criarProvedorWhatsAppFake();
    const { idMensagem } = await provedor.enviar({
      tipo: 'texto',
      para: '5535912340001',
      texto: 'Olá! Sua mensalidade vence amanhã.',
    });
    expect(idMensagem).toMatch(/^wamid\.fake\./);
    expect(provedor.enviadas).toHaveLength(1);
    expect(provedor.enviadas[0]).toMatchObject({ para: '5535912340001', idMensagem });
  });

  it('não registra o telefone inteiro no log (LGPD)', async () => {
    const provedor = criarProvedorWhatsAppFake();
    await provedor.enviar({
      tipo: 'template',
      para: '5535912340001',
      template: 'lembrete_mensalidade',
      idioma: 'pt_BR',
      parametros: ['Ana Clara', 'R$ 150,00'],
    });
    const registrado = JSON.stringify(vi.mocked(console.info).mock.calls);
    expect(registrado).toContain('0001');
    expect(registrado).not.toContain('5535912340001');
    expect(registrado).not.toContain('Ana Clara');
  });

  it('recusa telefone fora do formato DDI + DDD + número', async () => {
    const provedor = criarProvedorWhatsAppFake();
    for (const para of ['35912340001', '(35) 91234-0001', '']) {
      await expect(provedor.enviar({ tipo: 'texto', para, texto: 'oi' })).rejects.toThrow();
    }
    expect(provedor.enviadas).toHaveLength(0);
  });
});
