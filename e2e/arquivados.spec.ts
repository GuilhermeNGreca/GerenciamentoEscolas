import { existsSync } from 'node:fs';

import { expect, test } from '@playwright/test';
import postgres from 'postgres';

import { DONO, entrarNoPainel } from './auxiliares';

if (!process.env.DATABASE_URL && existsSync('.env.local')) {
  process.loadEnvFile('.env.local');
}

const NOME = 'Teodoro Arquivo E2E';
// Na lista, o link traz também a situação e a turma.
const LINK = new RegExp(`^${NOME}`);
const conectar = () =>
  postgres(process.env.DATABASE_URL!, { prepare: false, max: 1, onnotice: () => {} });

/** Apaga o aluno do teste e as matrículas dele. */
async function limpar() {
  const sql = conectar();
  try {
    const lista = await sql<{ id: string }[]>`select id from alunos where nome = ${NOME}`;
    for (const { id } of lista) {
      await sql`delete from matriculas where aluno_id = ${id}`;
      await sql`delete from alunos where id = ${id}`;
    }
  } finally {
    await sql.end();
  }
}

// Aluno próprio do teste, para não mexer nos alunos do seed.
test.beforeAll(async () => {
  await limpar();
  const sql = conectar();
  try {
    await sql`
      insert into alunos (escola_id, nome)
      select id, ${NOME} from escolas where slug = 'escola-ginga'`;
  } finally {
    await sql.end();
  }
});
test.afterAll(limpar);

test('dono arquiva um aluno, encontra nos arquivados, reativa e matricula de novo', async ({
  page,
}) => {
  await entrarNoPainel(page, DONO);
  await page.goto('/painel/alunos');
  await page.getByRole('link', { name: LINK }).filter({ visible: true }).first().click();
  await expect(page.getByRole('heading', { name: NOME })).toBeVisible();

  await page.getByRole('button', { name: 'Arquivar' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Arquivar aluno' }).click();
  await expect(page).toHaveURL(/\/painel\/alunos$/);
  await expect(page.getByRole('link', { name: LINK })).toHaveCount(0);

  await page.getByRole('link', { name: /Ver arquivados/ }).click();
  await expect(page.getByRole('heading', { name: 'Alunos arquivados' })).toBeVisible();
  await page.getByRole('link', { name: NOME }).click();
  await expect(page.getByText('Aluno arquivado', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Editar' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Matricular' })).toHaveCount(0);

  await page.getByRole('button', { name: 'Reativar aluno' }).click();
  await expect(
    page.getByText('Aluno reativado. Agora é só matricular em uma turma.'),
  ).toBeVisible();
  await expect(page.getByText('Aluno arquivado', { exact: true })).toHaveCount(0);

  await page.getByRole('button', { name: 'Matricular' }).click();
  const modal = page.getByRole('dialog', { name: 'Nova matrícula' });
  await modal.getByRole('combobox', { name: 'Turma' }).click();
  await page.getByRole('option', { name: /^Ballet Infantil/ }).click();
  await modal.getByRole('combobox', { name: 'Plano' }).click();
  await page.getByRole('option').first().click();
  await modal.getByRole('button', { name: 'Matricular' }).click();
  await expect(page.getByText('Aluno matriculado.')).toBeVisible();

  await page.goto('/painel/alunos');
  await expect(
    page.getByRole('link', { name: LINK }).filter({ visible: true }).first(),
  ).toBeVisible();
});
