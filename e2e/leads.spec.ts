import { randomInt } from 'node:crypto';
import { existsSync } from 'node:fs';

import { expect, test } from '@playwright/test';
import dayjs from 'dayjs';
import postgres from 'postgres';

import { DONO, entrarNoPainel } from './auxiliares';

if (!process.env.DATABASE_URL && existsSync('.env.local')) {
  process.loadEnvFile('.env.local');
}

// Dados únicos por execução; o afterAll apaga o lead, o aluno, o responsável e a conta criados.
const sufixo = randomInt(1000, 9999);
const VISITANTE = `Visitante Teste ${sufixo}`;
const ALUNO = `Aluno do Lead ${sufixo}`;
const CELULAR = `3596${String(randomInt(0, 1e7)).padStart(7, '0')}`;
const AMANHA = dayjs().add(1, 'day');

test.afterAll(async () => {
  const sql = postgres(process.env.DATABASE_URL!, { prepare: false, max: 1, onnotice: () => {} });
  try {
    await sql.begin(async (tx) => {
      await tx`delete from alunos where nome = ${ALUNO}`;
      await tx`delete from responsaveis where nome = ${VISITANTE}`;
      await tx`delete from leads where nome = ${VISITANTE}`;
      await tx`delete from auth.users where phone = ${`55${CELULAR}`}`;
    });
  } finally {
    await sql.end();
  }
});

test('visitante pede aula no mini-site; dono agenda a aula e converte o lead em aluno', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 780 });

  // Visitante, sem login.
  await page.goto('/e/escola-ginga');
  await expect(page.getByRole('heading', { name: 'Escola Ginga', level: 1 })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Falar no WhatsApp' })).toHaveAttribute(
    'href',
    /^https:\/\/wa\.me\/55\d{11}\?text=/,
  );
  const cartaoDaTurma = page
    .getByText('Ballet Infantil', { exact: true })
    .locator('xpath=../../..');
  await cartaoDaTurma.getByRole('link', { name: 'Quero experimentar' }).click();
  await expect(page).toHaveURL(/\?turma=[0-9a-f-]{36}#agendar$/);
  await expect(page.getByRole('combobox', { name: 'Turma de interesse' })).toHaveValue(
    'Ballet · Ballet Infantil',
  );

  const nome = page.getByLabel('Seu nome');
  await expect(async () => {
    await nome.fill(VISITANTE);
    await expect(nome).toHaveValue(VISITANTE, { timeout: 500 });
  }).toPass();
  await page.getByLabel('Celular (WhatsApp)').fill(CELULAR);
  await page.getByLabel('Idade do aluno').fill('6');
  await page.getByRole('button', { name: 'Quero agendar' }).click();
  await expect(page.getByText('Para enviar, autorize o contato da escola.')).toBeVisible();
  await page.getByRole('checkbox', { name: /Autorizo a Escola Ginga/ }).check();
  await page.getByRole('button', { name: 'Quero agendar' }).click();
  await expect(page.getByText('Pedido enviado!')).toBeVisible();

  // Dono vê o lead em "Novo", agenda a aula experimental e converte em aluno.
  await entrarNoPainel(page, DONO, '/painel/leads');
  await expect(page.getByRole('link', { name: /Leads.*leads novos/ })).toBeVisible();
  const lead = page.getByLabel(`Lead ${VISITANTE}`);
  await expect(lead.getByText('Ballet Infantil')).toBeVisible();
  await expect(lead.getByText('Idade do aluno: 6 anos.')).toBeVisible();

  await lead.getByRole('button', { name: `Mais ações de ${VISITANTE}` }).click();
  await page.getByRole('menuitem', { name: 'Agendar aula experimental' }).click();
  const agenda = page.getByRole('dialog', { name: 'Agendar aula experimental' });
  await agenda.getByLabel('Data').fill(AMANHA.format('DD/MM/YYYY'));
  await agenda.getByLabel('Hora').fill('17:30');
  await agenda.getByRole('button', { name: 'Agendar' }).click();
  await expect(page.getByText('Aula experimental agendada.')).toBeVisible();

  await page.getByText(/^Aula experimental \(\d+\)$/).click();
  await expect(
    lead.getByText(`Aula experimental: ${AMANHA.format('DD/MM/YYYY')} às 17:30`),
  ).toBeVisible();

  await lead.getByRole('link', { name: 'Converter em aluno' }).click();
  await expect(page.getByText(`Cadastro a partir do lead ${VISITANTE}`)).toBeVisible();
  await expect(page.getByLabel(/^Nome do responsável/)).toHaveValue(VISITANTE);
  // A primeira visita compila a página no servidor de desenvolvimento: espera ela assentar.
  await page.waitForLoadState('networkidle');
  const nomeAluno = page.getByLabel(/^Nome completo/);
  await expect(async () => {
    await nomeAluno.fill(ALUNO);
    await expect(nomeAluno).toHaveValue(ALUNO, { timeout: 500 });
  }).toPass();
  await page.getByRole('button', { name: 'Cadastrar aluno' }).click();
  await expect(page.getByRole('heading', { name: ALUNO, level: 2 })).toBeVisible();

  await page.goto('/painel/leads');
  await page.getByText(/^Matriculado \(\d+\)$/).click();
  await expect(page.getByLabel(`Lead ${VISITANTE}`).getByText('Matriculado')).toBeVisible();
});
