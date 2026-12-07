import { randomInt } from 'node:crypto';
import { existsSync } from 'node:fs';

import { expect, test } from '@playwright/test';
import postgres from 'postgres';

import { DONO, entrarNoPainel } from './auxiliares';

if (!process.env.DATABASE_URL && existsSync('.env.local')) {
  process.loadEnvFile('.env.local');
}

const sufixo = randomInt(1000, 9999);
const TURMA = `Turma Teste ${sufixo}`;
const MODALIDADE = `Modalidade Teste ${sufixo}`;

function conectar() {
  return postgres(process.env.DATABASE_URL!, { prepare: false, max: 1, onnotice: () => {} });
}

// Apaga do banco local tudo o que o teste criou (turma, horários, matrícula e modalidade).
test.afterAll(async () => {
  const sql = conectar();
  try {
    await sql.begin(async (tx) => {
      const turmas = await tx<{ id: string }[]>`select id from turmas where nome = ${TURMA}`;
      const ids = turmas.map((t) => t.id);
      if (ids.length) {
        await tx`delete from matriculas where turma_id in ${tx(ids)}`;
        await tx`delete from horarios_turma where turma_id in ${tx(ids)}`;
        await tx`delete from turmas where id in ${tx(ids)}`;
      }
      await tx`delete from modalidades where nome = ${MODALIDADE}`;
    });
  } finally {
    await sql.end();
  }
});

test('dono cria turma com modalidade nova e horário; turma com aluno não é desativada', async ({
  page,
}) => {
  await entrarNoPainel(page, DONO, '/painel/turmas');
  await expect(page.getByRole('heading', { name: 'Turmas', level: 2 })).toBeVisible();
  await page.getByRole('link', { name: 'Nova turma' }).click();

  // O servidor de desenvolvimento demora a hidratar a página na primeira visita: repete o
  // preenchimento até o React assumir o campo e o valor ficar.
  const nome = page.getByLabel('Nome da turma');
  await expect(async () => {
    await nome.fill(TURMA);
    await expect(nome).toHaveValue(TURMA, { timeout: 500 });
  }).toPass();
  await page.getByRole('combobox', { name: 'Modalidade' }).click();
  await page.getByRole('option', { name: '+ Nova modalidade' }).click();
  await page.getByLabel('Nome da nova modalidade').fill(MODALIDADE);
  await page.getByRole('combobox', { name: 'Professor' }).click();
  await page.getByRole('option', { name: 'Juliana Prado' }).click();
  await page.getByLabel('Capacidade').fill('10');

  // Segunda 15:30–16:30 cruza com o Ballet Infantil da Juliana (segunda 15:00–16:00).
  await page.getByRole('button', { name: 'Adicionar horário' }).click();
  await page.getByRole('combobox', { name: 'Dia do horário 1' }).click();
  await page.getByRole('option', { name: 'Segunda' }).click();
  await page.getByLabel('Início do horário 1').fill('15:30');
  await page.getByLabel('Fim do horário 1').fill('16:30');
  await expect(page.getByText(/Juliana Prado já dá aula em Ballet Infantil/)).toBeVisible();

  await page.getByRole('button', { name: 'Criar turma' }).click();
  await expect(page).toHaveURL(/\/painel\/turmas\/[0-9a-f-]{36}$/);
  await expect(page.getByRole('heading', { name: TURMA, level: 2 })).toBeVisible();
  await expect(page.getByText(MODALIDADE)).toBeVisible();
  await expect(page.getByText('Segunda, 15:30 às 16:30')).toBeVisible();
  await expect(page.getByText('0/10 vagas')).toBeVisible();
  const urlDaTurma = page.url();

  // Matricula um aluno do seed nesta turma (a matrícula é apagada no fim).
  await page.goto('/painel/alunos');
  await page
    .getByRole('link', { name: 'Ana Clara Silva' })
    .filter({ visible: true })
    .first()
    .click();
  await page.getByRole('button', { name: 'Matricular' }).click();
  const modal = page.getByRole('dialog', { name: 'Nova matrícula' });
  await modal.getByRole('combobox', { name: 'Turma' }).click();
  await page.getByRole('option', { name: new RegExp(`^${TURMA}`) }).click();
  await modal.getByRole('combobox', { name: 'Plano' }).click();
  await page.getByRole('option').first().click();
  await modal.getByRole('button', { name: 'Matricular' }).click();
  await expect(page.getByText('Aluno matriculado.')).toBeVisible();

  await page.goto(urlDaTurma);
  await expect(page.getByText('1/10 vagas')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Ana Clara Silva' })).toBeVisible();

  await page.getByRole('button', { name: 'Desativar' }).click();
  await page.getByRole('button', { name: 'Desativar turma' }).click();
  await expect(page.getByText(/Esta turma tem 1 aluno matriculado/)).toBeVisible();
});

test('professor vê só as próprias turmas e não edita', async ({ page }) => {
  const sql = conectar();
  const [balletInfantil] = await sql<{ id: string }[]>`
    select id from turmas where nome = 'Ballet Infantil' limit 1`;
  await sql.end();

  await entrarNoPainel(page, 'rafael@escolaginga.test', '/painel/turmas');
  await expect(page.getByRole('heading', { name: 'Minhas turmas', level: 2 })).toBeVisible();
  await expect(page.getByText('Futebol Sub-9')).toBeVisible();
  await expect(page.getByText('Futebol Sub-13')).toBeVisible();
  await expect(page.getByText('Ballet Infantil')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Nova turma' })).toHaveCount(0);
  // O menu do professor só tem o que ele pode abrir.
  await expect(page.getByRole('link', { name: 'Financeiro' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Alunos' })).toHaveCount(0);

  await page.getByText('Futebol Sub-9').click();
  await expect(page.getByRole('heading', { name: 'Futebol Sub-9', level: 2 })).toBeVisible();
  await expect(page.getByRole('heading', { name: /^Alunos \(\d+\)$/ })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Editar' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Desativar' })).toHaveCount(0);

  // Turma de outra professora: o RLS esconde.
  await page.goto(`/painel/turmas/${balletInfantil!.id}`);
  await expect(page.getByText('Turma não encontrada')).toBeVisible();
});
