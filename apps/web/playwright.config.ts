import { defineConfig } from '@playwright/test';

const port = 3100;
const mangadexPort = 3101;
export const databaseUrl =
  process.env.TEST_DATABASE_URL ?? 'postgres://mangafuki:mangafuki@localhost:5432/mangafuki_test';
export const outbox = `${import.meta.dirname}/test-results/emails.jsonl`;

export default defineConfig({
  testDir: 'e2e',
  forbidOnly: !!process.env.CI,
  use: {
    baseURL: `http://localhost:${port}`,
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    trace: 'retain-on-failure',
    // Para usar um Chromium já instalado na máquina.
    launchOptions: { executablePath: process.env.CHROMIUM_PATH || undefined },
  },
  projects: [
    { name: 'geral', testIgnore: 'populares.spec.ts' },
    // Zera as leituras de todo o site, então roda sozinho e no fim.
    { name: 'populares', testMatch: 'populares.spec.ts', dependencies: ['geral'] },
  ],
  webServer: [
    {
      command: `node e2e/mangadex.ts ${mangadexPort}`,
      port: mangadexPort,
      reuseExistingServer: !process.env.CI,
    },
    {
      command: `npm run db:migrate && npm run start -- --port ${port}`,
      env: {
        DATABASE_URL: databaseUrl,
        BETTER_AUTH_URL: `http://localhost:${port}`,
        BETTER_AUTH_SECRET: 'segredo-so-para-os-testes-0000000',
        MAIL_OUTBOX: outbox,
        STORAGE_DIR: `${import.meta.dirname}/test-results/storage`,
        MANGADEX_URL: `http://localhost:${mangadexPort}`,
        MANGADEX_COVERS_URL: `http://localhost:${mangadexPort}/covers`,
      },
      url: `http://localhost:${port}/pt-BR`,
      reuseExistingServer: !process.env.CI,
    },
  ],
});
