'use client';

import { SerwistProvider } from '@serwist/turbopack/react';

/**
 * Registra o service worker do PWA só para o painel (escopo /painel).
 * - Desligado em desenvolvimento, para o cache não servir JS velho durante o `pnpm dev`.
 * - cacheOnNavigation desligado: as páginas do painel têm dados pessoais e não vão para o cache.
 */
export function RegistroServiceWorker({ children }: { children: React.ReactNode }) {
  return (
    <SerwistProvider
      swUrl="/serwist/sw.js"
      options={{ scope: '/painel' }}
      disable={process.env.NODE_ENV === 'development'}
      cacheOnNavigation={false}
      reloadOnOnline={false}
    >
      {children}
    </SerwistProvider>
  );
}
