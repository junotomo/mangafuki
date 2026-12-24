import 'server-only';
import { and, countDistinct, desc, eq, gte, inArray } from 'drizzle-orm';
import { canRead, type Viewer } from '@/catalog/access';
import { getDb } from '@/db';
import { chapters, series, visits } from '@/db/schema';
import { dayOf } from './periods';

const readerOf = (viewer: Viewer, visitor: string | null) =>
  viewer ? `u:${viewer.id}` : visitor && `v:${visitor}`;

/** Anota que a pessoa abriu o mangá hoje. Repetir no mesmo dia não muda nada. */
export async function saveVisit(viewer: Viewer, visitor: string | null, seriesId: string) {
  const reader = readerOf(viewer, visitor);
  if (!reader) return;
  await getDb()
    .insert(visits)
    .values({ reader, seriesId, day: dayOf(new Date()) })
    .onConflictDoNothing();
}

/** Passa para a conta o que a pessoa leu antes de entrar, para ela não contar duas vezes. */
export async function claimVisits(viewer: NonNullable<Viewer>, visitor: string) {
  const before = eq(visits.reader, `v:${visitor}`);
  await getDb().transaction(async (tx) => {
    const found = await tx.delete(visits).where(before).returning();
    if (found.length === 0) return;
    const reader = `u:${viewer.id}`;
    await tx
      .insert(visits)
      .values(found.map((visit) => ({ ...visit, reader })))
      .onConflictDoNothing();
  });
}

export interface Ranked {
  id: string;
  title: string;
  readers: number;
}

/** Mangás com mais leitores desde um dia, ou desde o começo. Cada pessoa conta uma vez por mangá. */
export async function listMostRead(viewer: Viewer, since: string | null, limit: number): Promise<Ranked[]> {
  if (!canRead(viewer)) return [];
  const db = getDb();
  const readers = countDistinct(visits.reader);
  return db
    .select({ id: series.id, title: series.title, readers })
    .from(series)
    .innerJoin(visits, eq(visits.seriesId, series.id))
    .where(
      and(
        inArray(series.id, db.select({ id: chapters.seriesId }).from(chapters)),
        since ? gte(visits.day, since) : undefined,
      ),
    )
    .groupBy(series.id)
    .orderBy(desc(readers), series.title, series.id)
    .limit(limit);
}
