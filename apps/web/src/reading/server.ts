import 'server-only';
import { and, desc, eq } from 'drizzle-orm';
import { validate } from 'uuid';
import { canRead, type Viewer } from '@/catalog/access';
import { getDb } from '@/db';
import { chapters, readings, series } from '@/db/schema';

type SaveResult = 'saved' | 'visitor' | 'missing';

/** Guarda o capítulo aberto como o último lido do mangá. Só para quem tem conta. */
export async function saveReading(viewer: Viewer, seriesId: string, number: number): Promise<SaveResult> {
  if (!canRead(viewer) || !validate(seriesId)) return 'missing';
  const db = getDb();
  const [chapter] = await db
    .select({ id: chapters.id })
    .from(chapters)
    .where(and(eq(chapters.seriesId, seriesId), eq(chapters.number, number)));
  if (!chapter) return 'missing';
  if (!viewer) return 'visitor';
  const reading = { chapterId: chapter.id, readAt: new Date() };
  await db
    .insert(readings)
    .values({ userId: viewer.id, seriesId, ...reading })
    .onConflictDoUpdate({ target: [readings.userId, readings.seriesId], set: reading });
  return 'saved';
}

/** Últimos mangás visitados, do mais recente para o mais antigo. */
export async function listVisited(viewer: Viewer, limit: number) {
  if (!viewer || !canRead(viewer)) return [];
  return getDb()
    .select({ id: series.id, title: series.title, number: chapters.number, readAt: readings.readAt })
    .from(readings)
    .innerJoin(series, eq(readings.seriesId, series.id))
    .innerJoin(chapters, eq(readings.chapterId, chapters.id))
    .where(eq(readings.userId, viewer.id))
    .orderBy(desc(readings.readAt))
    .limit(limit);
}

/** Número do último capítulo que a pessoa abriu neste mangá. */
export async function lastRead(viewer: Viewer, seriesId: string): Promise<number | null> {
  if (!viewer || !canRead(viewer)) return null;
  const [found] = await getDb()
    .select({ number: chapters.number })
    .from(readings)
    .innerJoin(chapters, eq(readings.chapterId, chapters.id))
    .where(and(eq(readings.userId, viewer.id), eq(readings.seriesId, seriesId)));
  return found?.number ?? null;
}
