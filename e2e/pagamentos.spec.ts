import { existsSync } from 'node:fs';

import { expect, test } from '@playwright/test';
import postgres from 'postgres';

import { CELULAR_RESPONSAVEL, DONO, entrarNoPainel, entrarNoPortal } from './auxiliares';

if (!process.env.DATABASE_URL && existsSync('.env.local')) {
  process.loadEnvFile('.env.local');
}

const conectar = () =>
  postgres(process.env.DATABASE_URL!, { prepare: false, max: 1, onnotice: () => {} });
const inicio = new Date();
let emAberto: { id: string; status: string }[] = [];

// Guarda as mensalidades em aberto para devolvê-las ao estado original no fim.
test.beforeAll(async () => {
  const sql = conectar();
  try {
    emAberto = await sql<{ id: string; status: string }[]>`
      select id, status::text from cobrancas where status in ('pendente', 'atrasada')`;
  } finally {
    await sql.end();
  }
});

test.afterAll(async () => {
  const sql = conectar();
  try {
    await sql`delete from lembretes_cobranca where criado_em >= ${inicio}`;
    for (const { id, status } of emAberto) {
      await sql`
        update cobrancas set status = ${status}::status_cobranca, pago_em = null, metodo = null,
          id_externo = null, forma_emitida = null, pix_copia_e_cola = null, boleto_url = null,
          boleto_linha_digitavel = null, emitida_em = null
        where id = ${id} and (emitida_em >= ${inicio} or status::text <> ${status})`;
    }
    await sql`update responsaveis set cliente_id_externo = null where cliente_id_externo like 'cus_fake_%'`;
  } finally {
    await sql.end();
  }
});

test('responsável gera o Pix no portal e o pagamento confirmado aparece no painel', async ({
  page,
  browser,
}) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await entrarNoPortal(page, CELULAR_RESPONSAVEL, '/portal/mensalidades');
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: 'Pagar com Pix' }).first().click();
  const codigo = page.getByLabel('Código Pix');
  await expect(codigo).toBeVisible();
  await expect(codigo).toHaveText(/^000201/);
  await expect(page.getByRole('button', { name: 'Copiar Pix' })).toBeVisible();

  const cartao = page.locator('.mantine-Card-root').filter({ has: codigo });
  const aluno = (await cartao.textContent())!.includes('Miguel Silva')
    ? 'Miguel Silva'
    : 'Ana Clara Silva';

  // O dono vê o mesmo Pix na ficha do aluno e simula o pagamento pelo provedor de teste.
  const contexto = await browser.newContext({ viewport: { width: 360, height: 780 } });
  const painel = await contexto.newPage();
  await entrarNoPainel(painel, DONO, '/painel/alunos');
  await painel.getByRole('link', { name: aluno }).first().click();
  await expect(painel).toHaveURL(/\/painel\/alunos\/[0-9a-f-]{36}$/);
  await painel.waitForLoadState('networkidle');
  const cobranca = painel.getByLabel(/^Cobrança /).filter({ has: painel.getByLabel('Código Pix') });
  await expect(cobranca).toHaveCount(1);
  await cobranca.getByRole('button', { name: 'Mais ações da cobrança' }).click();
  await painel.getByRole('menuitem', { name: 'Simular pagamento (teste)' }).click();
  await expect(painel.getByText('Pagamento confirmado pelo provedor de teste.')).toBeVisible();

  const paga = painel.getByLabel(/^Cobrança /).filter({ hasText: /Pago em .* · Pix/ });
  await expect(paga.first()).toBeVisible();

  // De volta ao portal, a mensalidade aparece como paga.
  await page.reload();
  await expect(page.getByLabel('Código Pix')).toHaveCount(0);

  // Lembretes: o cartão mostra o que cabe hoje e o envio esvazia a lista.
  await painel.goto('/painel/financeiro');
  const lembretes = painel.getByLabel('Lembretes de hoje');
  await expect(lembretes).toBeVisible();
  const enviar = lembretes.getByRole('button', { name: /^Enviar \d+ lembretes?$/ });
  if (await enviar.isVisible()) {
    await enviar.click();
    await expect(painel.getByText(/lembretes? enviados?\.$/).first()).toBeVisible();
  }
  await contexto.close();
});
