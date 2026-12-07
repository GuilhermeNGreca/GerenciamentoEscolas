import { defineConfig, devices } from '@playwright/test';

/**
 * Testes ponta a ponta. Precisam do Supabase local rodando (`pnpm exec supabase start`) e do
 * seed aplicado (`pnpm db:seed`). O servidor roda na porta 3000 porque o hook de SMS do Supabase
 * local aponta para ela (supabase/config.jsonc): pare o seu `pnpm dev` antes de rodar.
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://localhost:3000',
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'celular', use: { ...devices['Pixel 7'] } }],
  webServer: {
    command: 'node e2e/servidor.mjs',
    url: 'http://localhost:3000',
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
