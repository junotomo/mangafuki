import 'server-only';
import { and, count, countDistinct, desc, eq, gt, gte, inArray, sql } from 'drizzle-orm';
import { canRead, type Viewer } from '@/catalog/access';
import { getDb } from '@/db';
import { chapters, favorites, series, visits } from '@/db/schema';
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

/** Mangás com mais leitores desde um dia. Cada pessoa conta uma vez por mangá. */
export async function listMostRead(viewer: Viewer, since: string, limit: number): Promise<Ranked[]> {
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
        gte(visits.day, since),
      ),
    )
    .groupBy(series.id)
    .orderBy(desc(readers), series.title, series.id)
    .limit(limit);
}

/** Mangás mais populares de todo o tempo. Cada leitor e cada favorito vale um ponto. */
export async function listMostPopular(viewer: Viewer, limit: number): Promise<{ id: string }[]> {
  if (!canRead(viewer)) return [];
  const db = getDb();
  const read = db
    .select({ seriesId: visits.seriesId, total: countDistinct(visits.reader).as('readers') })
    .from(visits)
    .groupBy(visits.seriesId)
    .as('read');
  const liked = db
    .select({ seriesId: favorites.seriesId, total: count().as('likes') })
    .from(favorites)
    .groupBy(favorites.seriesId)
    .as('liked');
  const points = sql<number>`coalesce(${read.total}, 0) + coalesce(${liked.total}, 0)`;
  return db
    .select({ id: series.id })
    .from(series)
    .leftJoin(read, eq(read.seriesId, series.id))
    .leftJoin(liked, eq(liked.seriesId, series.id))
    .where(and(inArray(series.id, db.select({ id: chapters.seriesId }).from(chapters)), gt(points, 0)))
    .orderBy(desc(points), series.title, series.id)
    .limit(limit);
}
