/**
 * Webhook de pagamentos ponta a ponta no banco LOCAL (rode `pnpm db:seed` antes):
 * provedor fake → POST /api/webhooks/pagamentos → cobrança atualizada.
 * Usa uma cobrança pendente do seed e restaura o estado original no fim de cada teste.
 */
import { existsSync } from 'node:fs';

import postgres from 'postgres';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

if (!process.env.DATABASE_URL && existsSync('.env.local')) {
  process.loadEnvFile('.env.local');
}
const TOKEN = 'token-de-teste-do-webhook';
process.env.PAGAMENTOS_WEBHOOK_TOKEN = TOKEN;

const { obterDatabaseUrl } = await import('@/db/env');
const { POST } = await import('@/app/api/webhooks/pagamentos/route');
const { criarProvedorFake } = await import('@/lib/pagamentos/fake');

const sql = postgres(obterDatabaseUrl(), { prepare: false, max: 1, onnotice: () => {} });

type Cobranca = {
  id: string;
  status: string;
  pago_em: Date | null;
  metodo: string | null;
  id_externo: string | null;
  valor_centavos: number;
};
let original: Cobranca;

function chamarWebhook(corpo: unknown, token: string | null = TOKEN) {
  const headers = new Headers({ 'content-type': 'application/json' });
  if (token !== null) headers.set('x-webhook-token', token);
  return POST(
    new Request('http://localhost/api/webhooks/pagamentos', {
      method: 'POST',
      headers,
      body: JSON.stringify(corpo),
    }),
  );
}

async function lerCobranca() {
  const [linha] = await sql<Cobranca[]>`
    select id, status, pago_em, metodo, id_externo, valor_centavos from cobrancas
    where id = ${original.id}`;
  return linha!;
}

/** Cria a cobrança no provedor fake e grava o id externo na cobrança do seed. */
async function vincularAoProvedor(provedor: ReturnType<typeof criarProvedorFake>) {
  const { idExterno } = await provedor.criarCobranca({
    clienteIdExterno: 'cus_fake_teste',
    valorCentavos: original.valor_centavos,
    vencimento: '2026-12-10',
    descricao: 'Teste do webhook',
    metodo: 'pix',
    referenciaInterna: original.id,
  });
  await sql`update cobrancas set id_externo = ${idExterno} where id = ${original.id}`;
  return idExterno;
}

beforeEach(async () => {
  vi.spyOn(console, 'info').mockImplementation(() => {});
  const [pendente] = await sql<Cobranca[]>`
    select c.id, c.status, c.pago_em, c.metodo, c.id_externo, c.valor_centavos
    from cobrancas c join escolas e on e.id = c.escola_id
    where e.slug = 'escola-ginga' and c.status = 'pendente' and c.id_externo is null
    order by c.id limit 1`;
  if (!pendente) {
    throw new Error('Nenhuma cobrança pendente no seed. Rode `pnpm db:seed` antes do teste.');
  }
  original = pendente;
});

afterEach(async () => {
  vi.restoreAllMocks();
  await sql`
    update cobrancas set status = ${original.status}::status_cobranca, pago_em = ${original.pago_em},
      metodo = ${original.metodo}::metodo_pagamento, id_externo = ${original.id_externo}
    where id = ${original.id}`;
});

afterAll(async () => {
  await sql.end();
});

describe('POST /api/webhooks/pagamentos', () => {
  it('pagamento confirmado marca a cobrança como paga, e o reenvio não muda nada', async () => {
    const provedor = criarProvedorFake();
    const idExterno = await vincularAoProvedor(provedor);
    const corpo = provedor.simularPagamento(idExterno, new Date('2026-12-08T13:00:00Z'));

    const resposta = await chamarWebhook(corpo);
    expect(resposta.status).toBe(200);
    expect(await resposta.json()).toEqual({ resultado: 'atualizada' });

    const depois = await lerCobranca();
    expect(depois.status).toBe('paga');
    expect(depois.metodo).toBe('pix');
    expect(depois.pago_em?.toISOString()).toBe('2026-12-08T13:00:00.000Z');

    const reenvio = await chamarWebhook(corpo);
    expect(await reenvio.json()).toEqual({ resultado: 'ja_processada' });
    expect((await lerCobranca()).pago_em?.toISOString()).toBe('2026-12-08T13:00:00.000Z');
  });

  it('token errado é recusado e a cobrança não muda', async () => {
    const provedor = criarProvedorFake();
    const idExterno = await vincularAoProvedor(provedor);
    const corpo = provedor.simularPagamento(idExterno);

    expect((await chamarWebhook(corpo, 'token-errado')).status).toBe(401);
    expect((await chamarWebhook(corpo, null)).status).toBe(401);
    expect((await lerCobranca()).status).toBe('pendente');
  });

  it('cobrança vencida passa de pendente para atrasada', async () => {
    const provedor = criarProvedorFake();
    const idExterno = await vincularAoProvedor(provedor);

    const resposta = await chamarWebhook({ evento: 'cobranca_vencida', idExterno });
    expect(await resposta.json()).toEqual({ resultado: 'atualizada' });
    expect((await lerCobranca()).status).toBe('atrasada');
  });

  it('pagamento de cobrança cancelada é ignorado', async () => {
    const provedor = criarProvedorFake();
    const idExterno = await vincularAoProvedor(provedor);
    await chamarWebhook({ evento: 'cobranca_cancelada', idExterno });
    expect((await lerCobranca()).status).toBe('cancelada');

    const resposta = await chamarWebhook(provedor.simularPagamento(idExterno));
    expect(await resposta.json()).toEqual({ resultado: 'ignorada' });
    expect((await lerCobranca()).status).toBe('cancelada');
  });

  it('id externo desconhecido responde nao_encontrada', async () => {
    const resposta = await chamarWebhook({
      evento: 'pagamento_confirmado',
      idExterno: 'pay_fake_inexistente',
      pagoEm: '2026-12-08T13:00:00.000Z',
      metodo: 'pix',
    });
    expect(resposta.status).toBe(200);
    expect(await resposta.json()).toEqual({ resultado: 'nao_encontrada' });
  });
});
