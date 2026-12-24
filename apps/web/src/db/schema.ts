import type { Locale } from 'next-intl';
import { boolean, index, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import type { Theme } from '@/theme/theme';

const id = () => uuid('id').primaryKey();
const instant = (name: string) => timestamp(name, { withTimezone: true });
const createdAt = () => instant('created_at').notNull().defaultNow();
const updatedAt = () => instant('updated_at').notNull().defaultNow();
const userId = () =>
  uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' });

export const users = pgTable('users', {
  id: id(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('email_verified').notNull().default(false),
  image: text('image'),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const sessions = pgTable(
  'sessions',
  {
    id: id(),
    userId: userId(),
    token: text('token').notNull().unique(),
    expiresAt: instant('expires_at').notNull(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [index('sessions_user_id_idx').on(table.userId)],
);

/** Formas de entrar de cada usuário: senha ou Google. */
export const accounts = pgTable(
  'accounts',
  {
    id: id(),
    userId: userId(),
    accountId: text('account_id').notNull(),
    providerId: text('provider_id').notNull(),
    /** Resumo da senha. A senha nunca é guardada. */
    password: text('password'),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: instant('access_token_expires_at'),
    refreshTokenExpiresAt: instant('refresh_token_expires_at'),
    scope: text('scope'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [index('accounts_user_id_idx').on(table.userId)],
);

/** Links de uso único, como o de recuperar a senha. */
export const verifications = pgTable(
  'verifications',
  {
    id: id(),
    identifier: text('identifier').notNull(),
    value: text('value').notNull(),
    expiresAt: instant('expires_at').notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [index('verifications_identifier_idx').on(table.identifier)],
);

/** Escolhas de cada usuário. A linha nasce na primeira visita com a conta aberta. */
export const preferences = pgTable('preferences', {
  userId: userId().primaryKey(),
  theme: text('theme').$type<Theme>().notNull().default('dark'),
  themeAuto: boolean('theme_auto').notNull().default(false),
  /** Horários locais, no formato `HH:mm`. */
  lightFrom: text('light_from').notNull().default('07:00'),
  darkFrom: text('dark_from').notNull().default('18:00'),
  themeManualUntil: instant('theme_manual_until'),
  locale: text('locale').$type<Locale>().notNull().default('pt-BR'),
  /** Avisar quando sair capítulo novo dos favoritos. */
  notify: boolean('notify').notNull().default(true),
  updatedAt: updatedAt(),
});
