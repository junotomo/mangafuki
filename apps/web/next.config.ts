import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const config: NextConfig = {
  agentRules: false,
  experimental: { agentUpgrade: false },
  // Um segredo do link de senha não deve sair para outros sites pelo cabeçalho Referer.
  headers: async () => [
    { source: '/:path*', headers: [{ key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' }] },
    { source: '/:locale/nova-senha', headers: [{ key: 'Referrer-Policy', value: 'no-referrer' }] },
  ],
  poweredByHeader: false,
  turbopack: { root: import.meta.dirname },
};

export default createNextIntlPlugin('./src/i18n/request.ts')(config);
