import { existsSync, readFileSync } from 'node:fs';

import { expect, type Page } from '@playwright/test';

const MAILPIT = 'http://127.0.0.1:54324';
const LOG_DO_SERVIDOR = 'e2e/.servidor.log';

export const DONO = 'dono@escolaginga.test';
/** Celular da responsável Patrícia Silva no seed. */
export const CELULAR_RESPONSAVEL = '(35) 91234-0001';

async function aguardar<T>(buscar: () => Promise<T | null> | T | null, descricao: string) {
  for (let tentativa = 0; tentativa < 60; tentativa++) {
    const valor = await buscar();
    if (valor) return valor;
    await new Promise((resolver) => setTimeout(resolver, 500));
  }
  throw new Error(`Tempo esgotado esperando ${descricao}.`);
}

type MensagemMailpit = { ID: string; Created: string; To: { Address: string }[] };

/** Lê no Mailpit (caixa de e-mail do Supabase local) o código enviado depois de `desde`. */
async function codigoDoEmail(email: string, desde: Date) {
  return aguardar(async () => {
    const lista = (await (await fetch(`${MAILPIT}/api/v1/messages`)).json()) as {
      messages?: MensagemMailpit[];
    };
    const mensagem = lista.messages?.find(
      (m) => new Date(m.Created) >= desde && m.To.some((para) => para.Address === email),
    );
    if (!mensagem) return null;
    const corpo = (await (await fetch(`${MAILPIT}/api/v1/message/${mensagem.ID}`)).json()) as {
      Text: string;
    };
    return corpo.Text.match(/\b\d{6}\b/)?.[0] ?? null;
  }, 'o e-mail com o código');
}

function tamanhoDoLog() {
  return existsSync(LOG_DO_SERVIDOR) ? readFileSync(LOG_DO_SERVIDOR, 'utf8').length : 0;
}

/** Lê no log do `pnpm dev` o código de acesso impresso depois da posição `desde`. */
async function codigoDoTerminal(desde: number) {
  return aguardar(
    () =>
      readFileSync(LOG_DO_SERVIDOR, 'utf8')
        .slice(desde)
        .match(/\[código de acesso\] celular final \d{4} → (\d{6})/)?.[1] ?? null,
    'o código no terminal',
  );
}

/** O PinInput do Mantine é um grupo "Código de acesso" com um campo por dígito. */
function campoDoCodigo(page: Page) {
  return page.getByRole('group', { name: 'Código de acesso' }).getByRole('textbox').first();
}

async function digitarCodigo(page: Page, codigo: string) {
  await campoDoCodigo(page).click();
  // O formulário envia sozinho quando o 6º dígito é digitado.
  await page.keyboard.type(codigo);
  await page.waitForURL((url) => !url.pathname.endsWith('/entrar'));
}

export async function entrarNoPainel(page: Page, email: string, destino = '/painel') {
  await page.goto(destino);
  await page.getByLabel('E-mail').fill(email);
  const desde = new Date(Date.now() - 2_000);
  await page.getByRole('button', { name: 'Enviar código' }).click();
  await expect(campoDoCodigo(page)).toBeVisible();
  await digitarCodigo(page, await codigoDoEmail(email, desde));
}

export async function entrarNoPortal(page: Page, celular: string, destino = '/portal') {
  await page.goto(destino);
  await page.getByLabel('Celular com DDD').fill(celular);
  const desde = tamanhoDoLog();
  await page.getByRole('button', { name: 'Enviar código' }).click();
  await expect(campoDoCodigo(page)).toBeVisible();
  await digitarCodigo(page, await codigoDoTerminal(desde));
}

/** Na etapa do código, digita o que chegou no e-mail (enviado depois de `desde`). */
export async function digitarCodigoDoEmail(page: Page, email: string, desde: Date) {
  await expect(campoDoCodigo(page)).toBeVisible();
  await digitarCodigo(page, await codigoDoEmail(email, desde));
}
