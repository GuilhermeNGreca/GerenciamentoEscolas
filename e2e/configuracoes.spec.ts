import { existsSync } from 'node:fs';

import { expect, test, type Page } from '@playwright/test';
import postgres from 'postgres';

import { DONO, entrarNoPainel } from './auxiliares';

if (!process.env.DATABASE_URL && existsSync('.env.local')) {
  process.loadEnvFile('.env.local');
}

const PLANO = 'Plano E2E 3x por semana';
const EMAIL_PROFESSORA = 'paula.e2e@escolaginga.test';

// Desfaz o que o teste mudou: telefone da escola, plano e a professora (com a conta de login).
test.afterAll(async () => {
  const sql = postgres(process.env.DATABASE_URL!, { prepare: false, max: 1, onnotice: () => {} });
  try {
    await sql`update escolas set telefone = '35999990000' where slug = 'escola-ginga'`;
    await sql`delete from planos where nome = ${PLANO}`;
    await sql`
      delete from membros_escola m using auth.users u
      where u.id = m.user_id and u.email = ${EMAIL_PROFESSORA}`;
    await sql`delete from auth.users where email = ${EMAIL_PROFESSORA}`;
  } finally {
    await sql.end();
  }
});

/** Preenche um campo esperando a hidratação (o React pode zerar o valor digitado antes). */
async function preencher(page: Page, rotulo: string, valor: string) {
  const campo = page.getByRole('textbox', { name: rotulo });
  await expect(async () => {
    await campo.fill(valor);
    await expect(campo).toHaveValue(valor);
  }).toPass();
}

test('dono atualiza o WhatsApp, cria um plano e adiciona uma professora que já consegue entrar', async ({
  page,
  browser,
}) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await entrarNoPainel(page, DONO, '/painel/configuracoes');
  await expect(page).toHaveURL(/\/painel\/configuracoes\/escola$/);

  // 1. WhatsApp da escola aparece no mini-site.
  await preencher(page, 'WhatsApp da escola', '(35) 98888-7777');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('Dados da escola salvos.')).toBeVisible();
  await page.goto('/e/escola-ginga');
  await expect(page.locator('a[href*="wa.me/5535988887777"]').first()).toBeVisible();

  // 2. Plano novo aparece na matrícula.
  await page.goto('/painel/configuracoes/planos');
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: 'Novo plano' }).click();
  const modal = page.getByRole('dialog', { name: 'Novo plano' });
  await modal.getByLabel('Nome').fill(PLANO);
  await modal.getByLabel('Valor').fill('210,50');
  await modal.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('Plano criado.')).toBeVisible();
  await expect(page.getByLabel(`Plano ${PLANO}`, { exact: true })).toContainText(
    'R$ 210,50 por mês',
  );

  await page.goto('/painel/alunos');
  await page.getByRole('link', { name: 'Ana Clara Silva' }).first().click();
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: 'Matricular' }).click();
  await page.getByRole('dialog').getByRole('combobox', { name: 'Plano' }).click();
  await expect(page.getByRole('option', { name: new RegExp(PLANO) })).toBeVisible();
  await page.keyboard.press('Escape');

  // 3. Professora nova entra com o código do e-mail.
  await page.goto('/painel/configuracoes/equipe');
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: 'Adicionar pessoa' }).click();
  const adicionar = page.getByRole('dialog', { name: 'Adicionar à equipe' });
  await adicionar.getByLabel('Nome completo').fill('Paula Teste');
  await adicionar.getByLabel('E-mail').fill(EMAIL_PROFESSORA);
  await adicionar.getByRole('button', { name: 'Adicionar' }).click();
  await expect(page.getByText(/^Acesso criado/)).toBeVisible();
  await expect(page.getByLabel('Membro Paula Teste', { exact: true })).toContainText(
    'Nenhuma turma ativa',
  );

  const contexto = await browser.newContext({ viewport: { width: 360, height: 780 } });
  const professora = await contexto.newPage();
  await entrarNoPainel(professora, EMAIL_PROFESSORA);
  await expect(professora.getByRole('heading', { name: 'Olá, Paula Teste!' })).toBeVisible();
  await expect(professora.getByText('Nenhuma aula hoje.')).toBeVisible();
  await contexto.close();
});
