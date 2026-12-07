import { randomInt } from 'node:crypto';
import { existsSync } from 'node:fs';

import { expect, test } from '@playwright/test';
import postgres from 'postgres';

import { DONO, entrarNoPainel, entrarNoPortal } from './auxiliares';

if (!process.env.DATABASE_URL && existsSync('.env.local')) {
  process.loadEnvFile('.env.local');
}

// Dados únicos por execução; o afterAll apaga tudo o que o teste criou no banco local.
const sufixo = randomInt(1000, 9999);
const ALUNO = `Aluno Teste ${sufixo}`;
const RESPONSAVEL = `Responsável Teste ${sufixo}`;
const CELULAR = `3597${String(randomInt(0, 1e7)).padStart(7, '0')}`;
const CELULAR_FORMATADO = `(${CELULAR.slice(0, 2)}) ${CELULAR.slice(2, 7)}-${CELULAR.slice(7)}`;

test.afterAll(async () => {
  const sql = postgres(process.env.DATABASE_URL!, { prepare: false, max: 1, onnotice: () => {} });
  try {
    await sql.begin(async (tx) => {
      const alunos = await tx<{ id: string }[]>`select id from alunos where nome = ${ALUNO}`;
      const ids = alunos.map((a) => a.id);
      if (ids.length) {
        await tx`delete from matriculas where aluno_id in ${tx(ids)}`;
        await tx`delete from alunos where id in ${tx(ids)}`;
      }
      await tx`delete from responsaveis where nome = ${RESPONSAVEL}`;
      await tx`delete from auth.users where phone = ${`55${CELULAR}`}`;
    });
  } finally {
    await sql.end();
  }
});

test('dono cadastra aluno com responsável novo, matricula, e o responsável vê no portal', async ({
  page,
  browser,
}) => {
  await entrarNoPainel(page, DONO, '/painel/alunos');
  await page.getByRole('link', { name: 'Novo aluno' }).click();
  await expect(page.getByRole('heading', { name: 'Novo aluno' })).toBeVisible();

  // Validação no próprio formulário, antes de ir ao servidor.
  await page.getByRole('button', { name: 'Cadastrar aluno' }).click();
  await expect(page.getByText('Informe o nome completo.')).toBeVisible();

  await page.getByLabel('Nome completo').fill(ALUNO);
  await page.getByLabel('Nome do responsável').fill(RESPONSAVEL);
  // O asterisco de obrigatório faz parte do rótulo ("Celular *"); não confundir com "Celular do aluno".
  await page.getByRole('textbox', { name: /^Celular\s*\*?$/ }).fill(CELULAR_FORMATADO);
  await page.getByRole('button', { name: 'Cadastrar aluno' }).click();

  await expect(page).toHaveURL(/\/painel\/alunos\/[0-9a-f-]{36}$/);
  await expect(page.getByRole('heading', { name: ALUNO, level: 2 })).toBeVisible();
  await expect(page.getByText(RESPONSAVEL)).toBeVisible();
  await expect(page.getByText('Acessa o portal')).toBeVisible();
  await expect(page.getByText('Nenhuma matrícula ainda.')).toBeVisible();

  // Matrícula
  await page.getByRole('button', { name: 'Matricular' }).click();
  const modal = page.getByRole('dialog', { name: 'Nova matrícula' });
  await modal.getByRole('combobox', { name: 'Turma' }).click();
  await page.getByRole('option', { name: /^Ballet Infantil/ }).click();
  await modal.getByRole('combobox', { name: 'Plano' }).click();
  await page.getByRole('option').first().click();
  await modal.getByRole('button', { name: 'Matricular' }).click();

  await expect(page.getByText('Aluno matriculado.')).toBeVisible();
  await expect(modal).toBeHidden();
  await expect(page.getByText('Ballet Infantil', { exact: true })).toBeVisible();
  await expect(page.getByText('Ativa', { exact: true })).toBeVisible();

  // Pausar e reativar
  const acoes = page.getByRole('button', { name: 'Ações da matrícula em Ballet Infantil' });
  await acoes.click();
  await page.getByRole('menuitem', { name: 'Pausar' }).click();
  await expect(page.getByText('Pausada', { exact: true })).toBeVisible();
  await acoes.click();
  await page.getByRole('menuitem', { name: 'Reativar' }).click();
  await expect(page.getByText('Ativa', { exact: true })).toBeVisible();

  // O aluno aparece na lista com link para a ficha.
  await page.goto('/painel/alunos');
  await page.getByPlaceholder('Buscar por nome').fill(ALUNO);
  await expect(
    page.getByRole('link', { name: ALUNO }).filter({ visible: true }).first(),
  ).toBeVisible();

  // O responsável novo entra no portal e vê o horário do aluno.
  const contextoPortal = await browser.newContext();
  const portal = await contextoPortal.newPage();
  await entrarNoPortal(portal, CELULAR_FORMATADO, '/portal/horarios');
  await expect(portal).toHaveURL(/\/portal\/horarios$/);
  // Com um só aluno na família, a lista mostra a turma e os horários (sem repetir o nome).
  await expect(portal.getByText('Ballet Infantil').first()).toBeVisible();
  await expect(portal.getByRole('listitem').first()).toBeVisible();
  await contextoPortal.close();
});
