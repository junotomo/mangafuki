import 'server-only';
import { APIError, betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { hasLocale } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { after } from 'next/server';
import { v7 as uuidv7 } from 'uuid';
import { getDb } from '@/db';
import * as schema from '@/db/schema';
import { requireEnv } from '@/env';
import { routing } from '@/i18n/routing';
import { sendMail } from '@/mail/send';
import { NAME_MAX, PASSWORD_MAX, PASSWORD_MIN } from './rules';

export const hasGoogle = () => !!process.env.GOOGLE_CLIENT_ID && !!process.env.GOOGLE_CLIENT_SECRET;

/** O link volta para `/<idioma>/nova-senha`, então o idioma do e-mail sai dele. */
function localeFromLink(link: string) {
  const target = new URL(link).searchParams.get('callbackURL') ?? '';
  const locale = new URL(target, link).pathname.split('/')[1];
  return hasLocale(routing.locales, locale) ? locale : routing.defaultLocale;
}

function cleanName(name: string) {
  const clean = name.trim();
  if (!clean || clean.length > NAME_MAX) {
    throw new APIError('BAD_REQUEST', { code: 'INVALID_NAME', message: 'Invalid name' });
  }
  return clean;
}

function createAuth() {
  return betterAuth({
    appName: 'MangaFuki',
    baseURL: requireEnv('BETTER_AUTH_URL'),
    secret: requireEnv('BETTER_AUTH_SECRET'),
    database: drizzleAdapter(getDb(), { provider: 'pg', schema, usePlural: true }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: PASSWORD_MIN,
      maxPasswordLength: PASSWORD_MAX,
      revokeSessionsOnPasswordReset: true,
      async sendResetPassword({ user, url }) {
        const t = await getTranslations({ locale: localeFromLink(url), namespace: 'Mail' });
        await sendMail({ to: user.email, subject: t('resetSubject'), text: t('resetText', { url }) });
      },
    },
    // No banco, porque a hospedagem pode rodar várias cópias do site.
    rateLimit: { storage: 'database' },
    user: {
      // `input: false` impede que alguém escolha o próprio papel pela API.
      additionalFields: { role: { type: 'string', input: false, defaultValue: 'reader' } },
    },
    socialProviders: hasGoogle()
      ? {
          google: {
            clientId: requireEnv('GOOGLE_CLIENT_ID'),
            clientSecret: requireEnv('GOOGLE_CLIENT_SECRET'),
            mapProfileToUser: ({ name }) => ({ name: name.trim().slice(0, NAME_MAX) }),
          },
        }
      : {},
    databaseHooks: {
      user: {
        create: { before: async (user) => ({ data: { ...user, name: cleanName(user.name) } }) },
        update: {
          before: async (user) => ({
            data: user.name === undefined ? user : { ...user, name: cleanName(user.name) },
          }),
        },
      },
    },
    advanced: {
      database: { generateId: () => uuidv7() },
      // Envia o e-mail depois da resposta. Assim o tempo não revela se a conta existe.
      backgroundTasks: { handler: (task) => after(() => task) },
    },
  });
}

let auth: ReturnType<typeof createAuth> | undefined;

export function getAuth() {
  auth ??= createAuth();
  return auth;
}
