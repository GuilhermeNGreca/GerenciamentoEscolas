import { withSerwist } from '@serwist/turbopack';
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // As regras para agentes ficam no CLAUDE.md; evita que o `next dev` gere um AGENTS.md.
  agentRules: false,
  logging: {
    // LGPD: o Next registra os argumentos das server actions no terminal (e-mail, telefone, código).
    serverFunctions: false,
  },
  experimental: {
    agentUpgrade: false,
    optimizePackageImports: ['@mantine/core', '@mantine/hooks'],
  },
  async headers() {
    return [
      {
        // O service worker fica em /serwist/sw.js, mas controla o /painel.
        source: '/serwist/sw.js',
        headers: [
          { key: 'Service-Worker-Allowed', value: '/painel' },
          { key: 'Cache-Control', value: 'no-cache' },
        ],
      },
    ];
  },
};

export default withSerwist(nextConfig);
