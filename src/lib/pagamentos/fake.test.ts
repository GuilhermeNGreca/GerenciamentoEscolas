import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { criarProvedorFake } from '@/lib/pagamentos/fake';
import { crc16 } from '@/lib/pagamentos/pixFake';

const novaCobranca = {
  clienteIdExterno: 'cus_fake_1',
  valorCentavos: 15000,
  vencimento: '2026-12-10',
  descricao: 'Mensalidade Ballet 12/2026',
  referenciaInterna: '00000000-0000-4000-8000-000000000001',
};

describe('provedor de pagamentos fake', () => {
  beforeEach(() => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('cria cliente com id externo', async () => {
    const provedor = criarProvedorFake();
    const { idExterno } = await provedor.criarCliente({
      nome: 'Patrícia Silva',
      cpf: '12345678900',
    });
    expect(idExterno).toMatch(/^cus_fake_/);
  });

  it('registra no console sem dados pessoais', async () => {
    const provedor = criarProvedorFake();
    await provedor.criarCliente({ nome: 'Patrícia Silva', cpf: '12345678900' });
    await provedor.criarCobranca({ ...novaCobranca, metodo: 'pix' });
    const registrado = JSON.stringify(vi.mocked(console.info).mock.calls);
    expect(registrado).not.toContain('Patrícia');
    expect(registrado).not.toContain('12345678900');
  });

  it('gera um Pix copia e cola no formato BR Code, com valor e CRC corretos', async () => {
    const provedor = criarProvedorFake();
    const cobranca = await provedor.criarCobranca({ ...novaCobranca, metodo: 'pix' });

    expect(cobranca.status).toBe('pendente');
    const pix = cobranca.pix?.copiaECola ?? '';
    expect(pix.startsWith('000201')).toBe(true);
    expect(pix).toContain('br.gov.bcb.pix');
    expect(pix).toContain('5406150.00');
    expect(pix).toContain('chave-fake@pix.invalido');
    // Os 4 últimos caracteres são o CRC16 de todo o resto (incluindo "6304").
    expect(pix.slice(-4)).toBe(crc16(pix.slice(0, -4)));
  });

  it('calcula o CRC16 do BR Code conforme o padrão (CCITT-FALSE)', () => {
    expect(crc16('123456789')).toBe('29B1');
  });

  it('gera boleto com linha digitável', async () => {
    const provedor = criarProvedorFake();
    const cobranca = await provedor.criarCobranca({ ...novaCobranca, metodo: 'boleto' });
    expect(cobranca.boleto?.linhaDigitavel).toBeTruthy();
    expect(cobranca.pix).toBeUndefined();
  });

  it('recusa valores que não são centavos inteiros positivos', async () => {
    const provedor = criarProvedorFake();
    await expect(
      provedor.criarCobranca({ ...novaCobranca, metodo: 'pix', valorCentavos: 150.5 }),
    ).rejects.toThrow();
    await expect(
      provedor.criarCobranca({ ...novaCobranca, metodo: 'pix', valorCentavos: 0 }),
    ).rejects.toThrow();
  });

  it('consulta, simula pagamento e não deixa cancelar cobrança paga', async () => {
    const provedor = criarProvedorFake();
    const { idExterno } = await provedor.criarCobranca({ ...novaCobranca, metodo: 'pix' });

    expect((await provedor.consultarCobranca(idExterno)).status).toBe('pendente');

    const corpo = provedor.simularPagamento(idExterno, new Date('2026-12-08T13:00:00Z'));
    expect(await provedor.consultarCobranca(idExterno)).toEqual({
      idExterno,
      status: 'paga',
      valorCentavos: 15000,
      pagoEm: '2026-12-08T13:00:00.000Z',
    });
    expect(corpo).toEqual({
      evento: 'pagamento_confirmado',
      idExterno,
      pagoEm: '2026-12-08T13:00:00.000Z',
      metodo: 'pix',
    });

    await expect(provedor.cancelarCobranca(idExterno)).rejects.toThrow();
  });

  it('cancela cobrança pendente', async () => {
    const provedor = criarProvedorFake();
    const { idExterno } = await provedor.criarCobranca({ ...novaCobranca, metodo: 'boleto' });
    await provedor.cancelarCobranca(idExterno);
    expect((await provedor.consultarCobranca(idExterno)).status).toBe('cancelada');
  });

  it('dá erro ao consultar cobrança inexistente', async () => {
    const provedor = criarProvedorFake();
    await expect(provedor.consultarCobranca('pay_fake_nao_existe')).rejects.toThrow();
  });

  it('traduz o corpo do webhook para o evento interno', () => {
    const { webhook } = criarProvedorFake();
    expect(
      webhook.interpretarEvento({
        evento: 'pagamento_confirmado',
        idExterno: 'pay_fake_1',
        pagoEm: '2026-12-08T13:00:00.000Z',
        metodo: 'pix',
      }),
    ).toEqual({
      tipo: 'pagamento_confirmado',
      idExterno: 'pay_fake_1',
      pagoEm: '2026-12-08T13:00:00.000Z',
      metodo: 'pix',
    });
    expect(webhook.interpretarEvento({ evento: 'cobranca_vencida', idExterno: 'x' })).toEqual({
      tipo: 'cobranca_vencida',
      idExterno: 'x',
    });
    expect(webhook.interpretarEvento({ evento: 'outro', idExterno: 'x' })).toBeNull();
    expect(webhook.interpretarEvento('lixo')).toBeNull();
  });
});

it('cancelar cobrança que o fake não conhece não falha (memória perdida no recarregamento)', async () => {
  const { criarProvedorFake } = await import('./fake');
  await expect(
    criarProvedorFake().cancelarCobranca('pay_fake_inexistente'),
  ).resolves.toBeUndefined();
});
