import { expect, test, type Page } from '@playwright/test';

import { CELULAR_RESPONSAVEL, DONO, entrarNoPainel, entrarNoPortal } from './auxiliares';

/** Tabela (computador) e cartões (celular) existem no HTML; só um deles fica visível. */
const visivel = (page: Page, texto: string) =>
  page.getByText(texto, { exact: true }).filter({ visible: true }).first();

const SESSAO_DO_RESPONSAVEL = 'test-results/.sessao-responsavel.json';

test('dono faz login e vê a lista de alunos', async ({ page }) => {
  await entrarNoPainel(page, DONO, '/painel/alunos');

  await expect(page).toHaveURL(/\/painel\/alunos$/);
  await expect(page.getByRole('heading', { name: 'Alunos', level: 2 })).toBeVisible();
  await expect(visivel(page, 'Ana Clara Silva')).toBeVisible();
  await expect(visivel(page, 'Miguel Silva')).toBeVisible();
});

// O Supabase limita o reenvio de código para o mesmo celular (sms.max_frequency): o segundo teste reaproveita a
// sessão do login feito no primeiro, em vez de pedir outro código.
test.describe.serial('responsável', () => {
  test('faz login e vê as mensalidades', async ({ page, context }) => {
    await entrarNoPortal(page, CELULAR_RESPONSAVEL, '/portal/mensalidades');

    await expect(page).toHaveURL(/\/portal\/mensalidades$/);
    await expect(page.getByRole('heading', { name: 'Mensalidades', level: 2 })).toBeVisible();
    await expect(visivel(page, 'Em aberto')).toBeVisible();
    await expect(
      page
        .getByText(/R\$\s?\d/)
        .filter({ visible: true })
        .first(),
    ).toBeVisible();

    await context.storageState({ path: SESSAO_DO_RESPONSAVEL });
  });

  test('tenta abrir /painel e é bloqueado', async ({ browser }) => {
    const context = await browser.newContext({ storageState: SESSAO_DO_RESPONSAVEL });
    const page = await context.newPage();

    // Confirma que a sessão é válida: o portal abre normalmente.
    await page.goto('/portal');
    await expect(page).toHaveURL(/\/portal$/);

    await page.goto('/painel/alunos');

    await expect(page).toHaveURL(/\/painel\/entrar\?.*erro=sem-acesso/);
    await expect(page.getByText('Sem acesso')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Alunos' })).toHaveCount(0);
    await expect(page.getByText('Ana Clara Silva')).toHaveCount(0);
    await context.close();
  });
});
