import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // As regras para agentes ficam no CLAUDE.md; evita que o `next dev` gere um AGENTS.md.
  agentRules: false,
  experimental: {
    agentUpgrade: false,
    optimizePackageImports: ['@mantine/core', '@mantine/hooks'],
  },
};

export default nextConfig;
