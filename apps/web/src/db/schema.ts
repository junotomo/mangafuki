import type { Locale } from 'next-intl';
import {
  bigint,
  boolean,
  date,
  index,
  integer,
  numeric,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import type { Genre, PageLanguage } from '@/catalog/rules';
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
  /** `reader` ou `admin`. Só o comando `npm run admin` muda este valor. */
  role: text('role').notNull().default('reader'),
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

/** Tentativas recentes por endereço, para limitar quem tenta adivinhar senhas. */
export const rateLimits = pgTable('rate_limits', {
  id: id(),
  key: text('key').notNull().unique(),
  count: integer('count').notNull(),
  lastRequest: bigint('last_request', { mode: 'number' }).notNull(),
});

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
  /** Idioma das páginas que a pessoa prefere ler. */
  readingLanguage: text('reading_language').$type<PageLanguage>().notNull().default('en'),
  /** Avisar quando sair capítulo novo dos favoritos. */
  notify: boolean('notify').notNull().default(true),
  updatedAt: updatedAt(),
});

/** Obras do catálogo. */
export const series = pgTable('series', {
  id: id(),
  title: text('title').notNull(),
  originalTitle: text('original_title'),
  description: text('description'),
  authors: text('authors'),
  genres: text('genres').array().$type<Genre[]>().notNull().default([]),
  /** Quadrinhos ocidentais se leem da esquerda para a direita. */
  leftToRight: boolean('left_to_right').notNull().default(false),
  /** Crédito que a licença da obra exige, com os links da fonte e da licença. */
  credits: text('credits'),
  sourceUrl: text('source_url'),
  licenseUrl: text('license_url'),
  /** Obra de onde vieram os dados. O MangaDex pede crédito. */
  mangadexId: uuid('mangadex_id'),
  /** Nota de 1 a 10 e último capítulo no MangaDex. Ficam vazios se ele não informar. */
  mangadexRating: numeric('mangadex_rating', { precision: 4, scale: 2, mode: 'number' }),
  mangadexChapter: numeric('mangadex_chapter', { precision: 7, scale: 2, mode: 'number' }),
  /** Quando a nota e o capítulo foram conferidos. */
  mangadexCheckedAt: instant('mangadex_checked_at'),
  coverKey: text('cover_key').notNull(),
  coverType: text('cover_type').notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const chapters = pgTable(
  'chapters',
  {
    id: id(),
    seriesId: uuid('series_id')
      .notNull()
      .references(() => series.id, { onDelete: 'cascade' }),
    /** Aceita capítulos extras, como 10.5. */
    number: numeric('number', { precision: 7, scale: 2, mode: 'number' }).notNull(),
    title: text('title'),
    createdAt: createdAt(),
  },
  (table) => [uniqueIndex('chapters_series_id_number_idx').on(table.seriesId, table.number)],
);

/** Páginas de um capítulo em um idioma. */
export const editions = pgTable(
  'editions',
  {
    id: id(),
    chapterId: uuid('chapter_id')
      .notNull()
      .references(() => chapters.id, { onDelete: 'cascade' }),
    language: text('language').$type<PageLanguage>().notNull(),
    /** Quem declarou que a obra é autorizada ou de uso livre. */
    rightsConfirmedBy: uuid('rights_confirmed_by').references(() => users.id, { onDelete: 'set null' }),
    /** O número lido do nome do arquivo precisou de correção. */
    numberCorrected: boolean('number_corrected').notNull(),
    createdAt: createdAt(),
  },
  (table) => [uniqueIndex('editions_chapter_id_language_idx').on(table.chapterId, table.language)],
);

export const pages = pgTable(
  'pages',
  {
    id: id(),
    editionId: uuid('edition_id')
      .notNull()
      .references(() => editions.id, { onDelete: 'cascade' }),
    /** Começa em 1. */
    position: integer('position').notNull(),
    storageKey: text('storage_key').notNull(),
    contentType: text('content_type').notNull(),
    width: integer('width').notNull(),
    height: integer('height').notNull(),
  },
  (table) => [uniqueIndex('pages_edition_id_position_idx').on(table.editionId, table.position)],
);

/** Último capítulo que cada pessoa abriu em cada mangá. */
export const readings = pgTable(
  'readings',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    seriesId: uuid('series_id')
      .notNull()
      .references(() => series.id, { onDelete: 'cascade' }),
    chapterId: uuid('chapter_id')
      .notNull()
      .references(() => chapters.id, { onDelete: 'cascade' }),
    readAt: instant('read_at').notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.seriesId] }),
    index('readings_user_id_read_at_idx').on(table.userId, table.readAt),
  ],
);

/** Quem abriu cada mangá em cada dia. É a base do Top 10 e dos mais populares. */
export const visits = pgTable(
  'visits',
  {
    /** `u:` e o id da conta, ou `v:` e o número aleatório que o navegador de um visitante guarda. */
    reader: text('reader').notNull(),
    seriesId: uuid('series_id')
      .notNull()
      .references(() => series.id, { onDelete: 'cascade' }),
    /** Dia no horário de São Paulo. */
    day: date('day', { mode: 'string' }).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.reader, table.seriesId, table.day] }),
    index('visits_day_series_id_idx').on(table.day, table.seriesId),
  ],
);

export const comments = pgTable(
  'comments',
  {
    id: id(),
    seriesId: uuid('series_id')
      .notNull()
      .references(() => series.id, { onDelete: 'cascade' }),
    /** Vazio em um comentário sobre o mangá inteiro. */
    chapterId: uuid('chapter_id').references(() => chapters.id, { onDelete: 'cascade' }),
    authorId: uuid('author_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    text: text('text').notNull(),
    spoiler: boolean('spoiler').notNull(),
    createdAt: createdAt(),
    /** O texto é apagado junto. A linha fica para o limite de envios não recomeçar. */
    deletedAt: instant('deleted_at'),
  },
  (table) => [
    index('comments_series_id_chapter_id_id_idx').on(table.seriesId, table.chapterId, table.id),
    index('comments_author_id_created_at_idx').on(table.authorId, table.createdAt),
  ],
);

/** Uma denúncia por pessoa em cada comentário. */
export const commentReports = pgTable(
  'comment_reports',
  {
    commentId: uuid('comment_id')
      .notNull()
      .references(() => comments.id, { onDelete: 'cascade' }),
    reporterId: uuid('reporter_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdAt: createdAt(),
    /** O administrador leu a denúncia e manteve o comentário. */
    dismissedAt: instant('dismissed_at'),
  },
  (table) => [primaryKey({ columns: [table.commentId, table.reporterId] })],
);

/** Mangás que cada pessoa acompanha. */
export const favorites = pgTable(
  'favorites',
  {
    userId: userId(),
    seriesId: uuid('series_id')
      .notNull()
      .references(() => series.id, { onDelete: 'cascade' }),
    createdAt: createdAt(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.seriesId] }),
    index('favorites_series_id_idx').on(table.seriesId),
  ],
);

/** Aviso de capítulo novo de um favorito. Os capítulos do mesmo envio ficam em um aviso só. */
export const notices = pgTable(
  'notices',
  {
    id: id(),
    userId: userId(),
    seriesId: uuid('series_id')
      .notNull()
      .references(() => series.id, { onDelete: 'cascade' }),
    /** Envio que trouxe os capítulos. */
    batchId: uuid('batch_id').notNull(),
    createdAt: createdAt(),
    /** Muda quando o mesmo envio traz mais um capítulo. */
    updatedAt: updatedAt(),
    readAt: instant('read_at'),
    /** Primeira vez que a pessoa abriu o aviso. É a base da medida de avisos abertos. */
    openedAt: instant('opened_at'),
  },
  (table) => [
    uniqueIndex('notices_user_id_series_id_batch_id_idx').on(table.userId, table.seriesId, table.batchId),
    index('notices_user_id_updated_at_idx').on(table.userId, table.updatedAt),
  ],
);

export const noticeChapters = pgTable(
  'notice_chapters',
  {
    noticeId: uuid('notice_id')
      .notNull()
      .references(() => notices.id, { onDelete: 'cascade' }),
    chapterId: uuid('chapter_id')
      .notNull()
      .references(() => chapters.id, { onDelete: 'cascade' }),
  },
  (table) => [
    primaryKey({ columns: [table.noticeId, table.chapterId] }),
    index('notice_chapters_chapter_id_idx').on(table.chapterId),
  ],
);
