/// <reference lib="esnext" />
/// <reference lib="webworker" />
import {
  CacheFirst,
  ExpirationPlugin,
  Serwist,
  StaleWhileRevalidate,
  type PrecacheEntry,
  type RuntimeCaching,
  type SerwistGlobalConfig,
} from 'serwist';

// Service worker do painel (PWA), com escopo /painel. Gerado pela rota src/app/serwist/[path].
//
// Regra de cache (LGPD): só arquivos estáticos (JS, CSS, fontes e ícones). Páginas, dados de
// React Server Components, server actions e /api SEMPRE vão para a rede e nunca são guardados,
// porque contêm dados pessoais de alunos e responsáveis.

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

const cacheEstatico: RuntimeCaching[] = [
  {
    // Arquivos do build do Next têm hash no nome: podem ficar em cache sem expirar o conteúdo.
    matcher: ({ sameOrigin, url }) => sameOrigin && url.pathname.startsWith('/_next/static/'),
    handler: new CacheFirst({
      cacheName: 'estaticos-next',
      plugins: [new ExpirationPlugin({ maxEntries: 300, maxAgeSeconds: 30 * 24 * 60 * 60 })],
    }),
  },
  {
    matcher: ({ sameOrigin, url }) =>
      sameOrigin &&
      (url.pathname.startsWith('/icons/') || url.pathname === '/manifest.webmanifest'),
    handler: new StaleWhileRevalidate({
      cacheName: 'icones',
      plugins: [new ExpirationPlugin({ maxEntries: 20 })],
    }),
  },
];

const serwist = new Serwist({
  // Precache: só .next/static e public/ (padrão do @serwist/turbopack).
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: false,
  runtimeCaching: cacheEstatico,
});

serwist.addEventListeners();
