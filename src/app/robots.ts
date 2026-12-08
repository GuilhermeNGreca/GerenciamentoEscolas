import type { MetadataRoute } from 'next';

import { obterAmbiente } from '@/lib/ambiente';

export default function robots(): MetadataRoute.Robots {
  // Homologação e desenvolvimento não aparecem em buscadores.
  if (obterAmbiente() !== 'producao') {
    return { rules: { userAgent: '*', disallow: '/' } };
  }
  return { rules: { userAgent: '*', allow: '/', disallow: ['/painel', '/portal', '/api'] } };
}
