import { randomInt } from 'node:crypto';
import { existsSync } from 'node:fs';

import { expect, type Page, test } from '@playwright/test';
import postgres from 'postgres';

import { CELULAR_RESPONSAVEL, DONO, entrarNoPainel, entrarNoPortal } from './auxiliares';

if (!process.env.DATABASE_URL && existsSync('.env.local')) {
  process.loadEnvFile('.env.local');
}

const sufixo = randomInt(1000, 9999);
const AVISO_BALLET = `Ensaio geral ${sufixo}`;
const AVISO_SUB13 = `Treino extra Sub-13 ${sufixo}`;
const AVISO_SUB9 = `Treino na quadra 2 ${sufixo}`;

test.afterAll(async () => {
  const sql = postgres(process.env.DATABASE_URL!, { prepare: false, max: 1, onnotice: () => {} });
  try {
    await sql`delete from avisos where titulo like ${`% ${sufixo}`}`;
  } finally {
    await sql.end();
  }
});

async function publicar(page: Page, para: string, titulo: string) {
  const novo = page.getByRole('button', { name: 'Novo aviso' });
  const dialogo = page.getByRole('dialog', { name: 'Novo aviso' });
  await expect(async () => {
    await novo.click();
    await expect(dialogo).toBeVisible({ timeout: 1000 });
  }).toPass();
  const campoPara = dialogo.getByRole('combobox', { name: 'Para' });
  if ((await campoPara.inputValue()) !== para) {
    await campoPara.click();
    await page.getByRole('option', { name: para, exact: true }).click();
  }
  await dialogo.getByLabel('Título').fill(titulo);
  await dialogo.getByLabel('Mensagem').fill('Tragam garrafinha de água.');
  await dialogo.getByRole('button', { name: 'Publicar' }).click();
  await expect(page.getByText('Aviso publicado.')).toBeVisible();
  await expect(page.getByLabel(`Aviso ${titulo}`, { exact: true })).toBeVisible();
}

test('dono e professor publicam avisos; o responsável vê só os das turmas dos filhos', async ({
  page,
}) => {
  // Dono: um aviso para o Ballet Infantil (filha da Patrícia) e outro para o Sub-13 (sem filho dela).
  await entrarNoPainel(page, DONO, '/painel/avisos');
  await expect(page.getByRole('heading', { name: 'Avisos', level: 2 })).toBeVisible();
  await publicar(page, 'Ballet Infantil', AVISO_BALLET);
  await publicar(page, 'Futebol Sub-13', AVISO_SUB13);

  // Professor Rafael: vê o aviso da turma dele, não o do Ballet, e publica na ficha do Sub-9.
  await page.context().clearCookies();
  await entrarNoPainel(page, 'rafael@escolaginga.test', '/painel/avisos');
  await expect(page.getByLabel(`Aviso ${AVISO_SUB13}`, { exact: true })).toBeVisible();
  await expect(page.getByLabel(`Aviso ${AVISO_BALLET}`, { exact: true })).toHaveCount(0);
  // Não pode editar o aviso do dono.
  await expect(page.getByRole('button', { name: `Ações do aviso ${AVISO_SUB13}` })).toHaveCount(0);

  await page.goto('/painel/turmas');
  await page.getByText('Futebol Sub-9').click();
  await expect(page.getByRole('heading', { name: 'Futebol Sub-9', level: 2 })).toBeVisible();
  await publicar(page, 'Futebol Sub-9', AVISO_SUB9);
  await expect(page.getByRole('button', { name: `Ações do aviso ${AVISO_SUB9}` })).toBeVisible();

  // Responsável: vê os avisos do Ballet Infantil e do Sub-9, não o do Sub-13.
  await page.context().clearCookies();
  await entrarNoPortal(page, CELULAR_RESPONSAVEL, '/portal/avisos');
  const ballet = page.getByLabel(`Aviso ${AVISO_BALLET}`, { exact: true });
  await expect(ballet).toBeVisible();
  await expect(ballet.getByText('Para: Ballet Infantil')).toBeVisible();
  await expect(ballet.getByText('Novo', { exact: true })).toBeVisible();
  await expect(page.getByLabel(`Aviso ${AVISO_SUB9}`, { exact: true })).toBeVisible();
  await expect(page.getByLabel(`Aviso ${AVISO_SUB13}`, { exact: true })).toHaveCount(0);

  // O Início mostra o mais recente.
  await page.goto('/portal');
  await expect(page.getByLabel(`Aviso ${AVISO_SUB9}`, { exact: true })).toBeVisible();
});
