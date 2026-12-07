import { fileURLToPath } from 'node:url';

import { defineConfig } from 'vitest/config';

const alias = { '@': fileURLToPath(new URL('./src', import.meta.url)) };

export default defineConfig({
  resolve: { alias },
  test: {
    projects: [
      {
        resolve: { alias },
        test: {
          name: 'unit',
          environment: 'node',
          include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
          exclude: ['src/**/*.db.test.ts'],
        },
      },
      {
        // Testes que precisam do Supabase local rodando (pnpm test:db).
        resolve: { alias },
        test: {
          name: 'db',
          environment: 'node',
          include: ['src/**/*.db.test.ts'],
          fileParallelism: false,
          testTimeout: 30000,
        },
      },
    ],
  },
});
