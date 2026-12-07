import { createSerwistRoute } from '@serwist/turbopack';

// Serve o service worker em /serwist/sw.js (compilado de src/app/sw.ts pelo Serwist).
// O escopo /painel é liberado pelo cabeçalho Service-Worker-Allowed no next.config.ts.
export const { dynamic, dynamicParams, revalidate, generateStaticParams, GET } = createSerwistRoute(
  {
    swSrc: 'src/app/sw.ts',
    useNativeEsbuild: true,
  },
);
