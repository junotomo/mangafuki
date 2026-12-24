import 'server-only';
import { and, asc, count, desc, eq, inArray, isNull, lte, ne, or, sql } from 'drizzle-orm';
import { validate, v7 as uuidv7 } from 'uuid';
import { canRead, type Viewer } from '@/catalog/access';
import { getDb } from '@/db';
import { chapters, favorites, noticeChapters, notices, preferences, series, users } from '@/db/schema';

type Transaction = Parameters<Parameters<ReturnType<typeof getDb>['transaction']>[0]>[0];

interface NewChapter {
  seriesId: string;
  chapterId: string;
  /** Envio do capítulo. Os capítulos do mesmo envio ficam juntos. */
  batchId: string;
  addedBy: string;
}

/** Avisa quem favoritou o mangá, menos quem adicionou o capítulo e quem desligou os avisos. */
export async function announceChapter(tx: Transaction, { seriesId, chapterId, batchId, addedBy }: NewChapter) {
  const fans = await tx
    .select({ id: users.id, role: users.role })
    .from(favorites)
    .innerJoin(users, eq(favorites.userId, users.id))
    .leftJoin(preferences, eq(preferences.userId, users.id))
    .where(
      and(
        eq(favorites.seriesId, seriesId),
        ne(users.id, addedBy),
        // Quem nunca mexeu nas preferências recebe avisos.
        or(isNull(preferences.notify), preferences.notify),
      ),
    );
  const readers = fans.filter(canRead);
  if (readers.length === 0) return;
  const now = new Date();
  const created = await tx
    .insert(notices)
    .values(
      readers.map(({ id: userId }) => ({
        id: uuidv7(),
        userId,
        seriesId,
        batchId,
        createdAt: now,
        updatedAt: now,
      })),
    )
    .onConflictDoUpdate({
      target: [notices.userId, notices.seriesId, notices.batchId],
      // Um capítulo que chega depois faz o aviso voltar a ser novo.
      set: { updatedAt: now, readAt: null },
    })
    .returning({ noticeId: notices.id });
  await tx.insert(noticeChapters).values(created.map(({ noticeId }) => ({ noticeId, chapterId })));
}

export interface Notice {
  id: string;
  seriesId: string;
  title: string;
  updatedAt: string;
  fresh: boolean;
  /** Do primeiro para o último. */
  chapters: { number: number; title: string | null }[];
}

export interface NoticeList {
  /** Avisos novos, contando os que não cabem na lista. */
  fresh: number;
  items: Notice[];
}

const RECENT = 20;

/** Um aviso cujos capítulos foram todos excluídos não aparece mais. */
const visible = (userId: string) =>
  and(
    eq(notices.userId, userId),
    inArray(notices.id, getDb().select({ id: noticeChapters.noticeId }).from(noticeChapters)),
  );

/** Avisos mais recentes da pessoa. */
export async function listNotices(viewer: NonNullable<Viewer>): Promise<NoticeList> {
  if (!canRead(viewer)) return { fresh: 0, items: [] };
  const db = getDb();
  const [[total], found] = await Promise.all([
    db
      .select({ fresh: count() })
      .from(notices)
      .where(and(visible(viewer.id), isNull(notices.readAt))),
    db
      .select({
        id: notices.id,
        seriesId: notices.seriesId,
        title: series.title,
        updatedAt: notices.updatedAt,
        readAt: notices.readAt,
      })
      .from(notices)
      .innerJoin(series, eq(notices.seriesId, series.id))
      .where(visible(viewer.id))
      .orderBy(desc(notices.updatedAt), desc(notices.id))
      .limit(RECENT),
  ]);
  const listed = await db
    .select({ noticeId: noticeChapters.noticeId, number: chapters.number, title: chapters.title })
    .from(noticeChapters)
    .innerJoin(chapters, eq(noticeChapters.chapterId, chapters.id))
    .where(
      inArray(
        noticeChapters.noticeId,
        found.map(({ id }) => id),
      ),
    )
    .orderBy(asc(chapters.number));
  return {
    fresh: total?.fresh ?? 0,
    items: found
      .map(({ readAt, updatedAt, ...notice }) => ({
        ...notice,
        updatedAt: updatedAt.toISOString(),
        fresh: readAt === null,
        chapters: listed.filter(({ noticeId }) => noticeId === notice.id).map(({ number, title }) => ({ number, title })),
      }))
      .filter((notice) => notice.chapters.length > 0),
  };
}

/** Marca como lidos os avisos até o mais recente que a pessoa viu. */
export async function markRead(viewer: NonNullable<Viewer>, until: Date) {
  await getDb()
    .update(notices)
    .set({ readAt: new Date() })
    .where(and(eq(notices.userId, viewer.id), isNull(notices.readAt), lte(notices.updatedAt, until)));
}

/** Anota a primeira vez que a pessoa abriu o aviso. Devolve `false` se o aviso não é dela. */
export async function openNotice(viewer: NonNullable<Viewer>, id: string) {
  if (!validate(id)) return false;
  const now = new Date();
  const found = await getDb()
    .update(notices)
    .set({
      readAt: sql`coalesce(${notices.readAt}, ${now.toISOString()})`,
      openedAt: sql`coalesce(${notices.openedAt}, ${now.toISOString()})`,
    })
    .where(and(eq(notices.id, id), eq(notices.userId, viewer.id)))
    .returning({ id: notices.id });
  return found.length > 0;
}
