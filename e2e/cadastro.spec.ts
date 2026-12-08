import { existsSync } from 'node:fs';

import { expect, test } from '@playwright/test';
import postgres from 'postgres';

import { digitarCodigoDoEmail } from './auxiliares';

if (!process.env.DATABASE_URL && existsSync('.env.local')) {
  process.loadEnvFile('.env.local');
}

const EMAIL = 'marina.e2e@studio.test';
const ENDERECO = 'studio-danca-livre-e2e';

/** Apaga a escola criada pelo teste e a conta de login. */
async function limpar() {
  const sql = postgres(process.env.DATABASE_URL!, { prepare: false, max: 1, onnotice: () => {} });
  try {
    const [escola] = await sql<{ id: string }[]>`select id from escolas where slug = ${ENDERECO}`;
    if (escola) {
      for (const tabela of ['planos', 'modalidades', 'membros_escola']) {
        await sql`delete from ${sql(tabela)} where escola_id = ${escola.id}`;
      }
      await sql`delete from escolas where id = ${escola.id}`;
    }
    await sql`delete from auth.users where email = ${EMAIL}`;
  } finally {
    await sql.end();
  }
}

test.beforeAll(limpar);
test.afterAll(limpar);

test('escola nova se cadastra pela landing e chega ao painel com os primeiros passos', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto('/');
  await page.getByRole('link', { name: 'Criar minha escola' }).click();
  await expect(page.getByRole('heading', { name: 'Cadastre sua escola' })).toBeVisible();

  await page.waitForLoadState('networkidle');
  const campoEmail = page.getByLabel('E-mail');
  await expect(async () => {
    await campoEmail.fill(EMAIL);
    await expect(campoEmail).toHaveValue(EMAIL);
  }).toPass();
  const desde = new Date(Date.now() - 2_000);
  await page.getByRole('button', { name: 'Enviar código' }).click();
  await digitarCodigoDoEmail(page, EMAIL, desde);

  await expect(page.getByRole('heading', { name: 'Dados da escola' })).toBeVisible();
  await page.waitForLoadState('networkidle');
  const preencher = async (rotulo: string, valor: string) => {
    const campo = page.getByRole('textbox', { name: rotulo });
    await expect(async () => {
      await campo.fill(valor);
      await expect(campo).toHaveValue(valor);
    }).toPass();
  };
  await preencher('Seu nome', 'Marina Duarte');
  await preencher('Nome da escola', 'Studio Dança Livre E2E');
  // O endereço acompanha o nome.
  await expect(page.getByRole('textbox', { name: 'Endereço do mini-site' })).toHaveValue(ENDERECO);
  await preencher('WhatsApp da escola', '(35) 97777-6666');
  await preencher('Cidade', 'Itajubá');
  await page.getByRole('combobox', { name: 'Estado' }).fill('MG');
  await page.getByRole('option', { name: 'MG' }).click();
  await preencher('Modalidade principal', 'Dança contemporânea');
  await page.getByRole('textbox', { name: 'Valor por mês' }).fill('160');
  await page.getByRole('button', { name: 'Criar minha escola' }).click();

  await expect(page).toHaveURL(/\/painel$/);
  await expect(page.getByText('Studio Dança Livre E2E').first()).toBeVisible();
  const passos = page.getByLabel('Primeiros passos');
  await expect(passos).toContainText('0 de 4');
  await expect(passos.getByRole('link', { name: 'Criar turma' })).toBeVisible();

  // A escola nova já tem o plano para matricular e o mini-site no ar.
  await page.goto('/painel/configuracoes/planos');
  await expect(page.getByLabel('Plano Mensal', { exact: true })).toContainText('R$ 160,00 por mês');
  await page.goto(`/e/${ENDERECO}`);
  await expect(page.getByRole('heading', { name: 'Studio Dança Livre E2E' })).toBeVisible();
});
