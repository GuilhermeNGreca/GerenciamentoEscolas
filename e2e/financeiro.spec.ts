import { existsSync } from 'node:fs';

import { expect, test } from '@playwright/test';
import dayjs from 'dayjs';
import postgres from 'postgres';

import { CELULAR_RESPONSAVEL, DONO, entrarNoPainel, entrarNoPortal } from './auxiliares';

if (!process.env.DATABASE_URL && existsSync('.env.local')) {
  process.loadEnvFile('.env.local');
}

// O seed tem cobranças até o mês atual: o teste gera as do mês seguinte e apaga no fim.
const proximo = dayjs().add(1, 'month');
const MES = proximo.format('YYYY-MM');
const ROTULO_MES = `${['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'][proximo.month()]}/${proximo.year()}`;
const DESCRICAO = `Mensalidade Ballet Infantil ${proximo.format('MM/YYYY')}`;
const inicio = new Date();

test.afterAll(async () => {
  const sql = postgres(process.env.DATABASE_URL!, { prepare: false, max: 1, onnotice: () => {} });
  try {
    await sql`delete from cobrancas where competencia = ${`${MES}-01`} and criado_em >= ${inicio}`;
  } finally {
    await sql.end();
  }
});

test('dono gera as mensalidades do mês, registra um pagamento e o responsável vê como paga', async ({
  page,
}) => {
  await entrarNoPainel(page, DONO, `/painel/financeiro?mes=${MES}`);
  await expect(page.getByRole('heading', { name: 'Financeiro', level: 2 })).toBeVisible();

  const gerar = page.getByRole('button', { name: `Gerar mensalidades de ${ROTULO_MES}` });
  const dialogo = page.getByRole('dialog', { name: `Gerar mensalidades de ${ROTULO_MES}` });
  // Repete o clique até a página hidratar e o modal abrir.
  await expect(async () => {
    await gerar.click();
    await expect(dialogo).toBeVisible({ timeout: 1000 });
  }).toPass();
  await dialogo.getByRole('button', { name: /^Gerar \d+$/ }).click();
  await expect(page.getByText(/mensalidades? geradas?\./)).toBeVisible();
  await expect(
    page.getByRole('button', { name: `Mensalidades de ${ROTULO_MES} geradas` }),
  ).toBeDisabled();

  await page.getByRole('textbox', { name: 'Buscar por aluno' }).fill('ana clara');
  const cartao = page.getByLabel(`Cobrança ${DESCRICAO}`);
  await expect(cartao).toHaveCount(1);
  await expect(cartao.getByText('A vencer')).toBeVisible();
  await cartao.getByRole('button', { name: 'Recebi' }).click();

  const pagamento = page.getByRole('dialog', { name: 'Registrar pagamento' });
  await pagamento.getByRole('combobox', { name: 'Forma de pagamento' }).click();
  await page.getByRole('option', { name: 'Pix' }).click();
  await pagamento.getByRole('button', { name: 'Registrar' }).click();
  await expect(page.getByText('Pagamento registrado.')).toBeVisible();
  await expect(cartao.getByText('Paga', { exact: true })).toBeVisible();
  await expect(cartao.getByText(/Pago em \d{2}\/\d{2}\/\d{4} · Pix/)).toBeVisible();

  // O responsável (mãe da Ana Clara) vê a mensalidade como paga no portal.
  await page.context().clearCookies();
  await entrarNoPortal(page, CELULAR_RESPONSAVEL, '/portal/mensalidades');
  const noPortal = page.getByText(DESCRICAO).filter({ visible: true });
  await expect(noPortal).toBeVisible();
  await expect(
    noPortal
      .locator('xpath=ancestor::*[contains(@class, "mantine-Card-root")][1]')
      .getByText('Paga', { exact: true }),
  ).toBeVisible();
});
