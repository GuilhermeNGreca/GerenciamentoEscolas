import { existsSync } from 'node:fs';

import { expect, test } from '@playwright/test';
import dayjs from 'dayjs';
import postgres from 'postgres';

import { entrarNoPainel } from './auxiliares';

if (!process.env.DATABASE_URL && existsSync('.env.local')) {
  process.loadEnvFile('.env.local');
}

const inicio = new Date();

// O seed tem chamadas até ontem: o teste faz a de hoje e a apaga no fim.
test.afterAll(async () => {
  const sql = postgres(process.env.DATABASE_URL!, { prepare: false, max: 1, onnotice: () => {} });
  try {
    await sql`
      delete from presencas p using turmas t
      where t.id = p.turma_id and t.nome = 'Futebol Sub-9' and p.criado_em >= ${inicio}`;
  } finally {
    await sql.end();
  }
});

test('professor faz a chamada no celular e a frequência aparece na ficha da turma', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await entrarNoPainel(page, 'rafael@escolaginga.test');
  await expect(page.getByRole('heading', { name: 'Olá, Rafael Moura!' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Aulas de hoje' })).toBeVisible();

  await page.goto('/painel/turmas');
  await page.getByText('Futebol Sub-9').click();
  await expect(page.getByRole('heading', { name: 'Futebol Sub-9', level: 2 })).toBeVisible();
  await page.getByRole('link', { name: 'Fazer chamada' }).click();
  await expect(page).toHaveURL(/\/chamada$/);
  await page.waitForLoadState('networkidle');

  const linhas = page.getByLabel(/^Chamada de /);
  const total = await linhas.count();
  expect(total).toBeGreaterThan(1);
  const primeira = linhas.first();
  const nome = (await primeira.getAttribute('aria-label'))!.replace('Chamada de ', '');

  // Todos começam presentes; marca a falta do primeiro.
  await expect(page.getByText(`${total} presentes · 0 faltas`)).toBeVisible();
  await primeira.getByText('Faltou').click();
  await expect(page.getByText(`${total - 1} presentes · 1 falta`)).toBeVisible();
  await page.getByRole('button', { name: 'Salvar chamada' }).click();
  await expect(page.getByText('Chamada salva.')).toBeVisible();
  await expect(page.getByText(/^Chamada feita por Rafael Moura em/)).toBeVisible();

  const dias = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  const hoje = dayjs();
  const rotulo = `${dias[hoje.day()]} ${hoje.format('DD/MM')}`;

  await page.getByRole('link', { name: '← Futebol Sub-9' }).click();
  await expect(page.getByRole('link', { name: rotulo })).toBeVisible();
  await expect(page.getByText(`${total - 1} de ${total} presentes`).first()).toBeVisible();
  // O aluno que faltou tem ao menos 1 falta nos últimos 30 dias.
  const fichaDoAluno = page
    .getByText(nome, { exact: true })
    .locator('xpath=ancestor::*[contains(@class, "mantine-Paper-root")][1]');
  await expect(fichaDoAluno.getByText(/^Frequência \d+% em 30 dias · \d+ faltas?$/)).toBeVisible();
});
