import 'server-only';
import { and, eq } from 'drizzle-orm';
import { validate } from 'uuid';
import { canRead, type Viewer } from '@/catalog/access';
import { getDb } from '@/db';
import { favorites, series } from '@/db/schema';

/** Guarda ou desfaz um favorito. Devolve `false` se o mangá não existe para esta pessoa. */
export async function setFavorite(viewer: NonNullable<Viewer>, seriesId: string, favorite: boolean) {
  if (!canRead(viewer) || !validate(seriesId)) return false;
  const db = getDb();
  const [found] = await db.select({ id: series.id }).from(series).where(eq(series.id, seriesId));
  if (!found) return false;
  if (favorite) {
    await db.insert(favorites).values({ userId: viewer.id, seriesId }).onConflictDoNothing();
  } else {
    await db.delete(favorites).where(and(eq(favorites.userId, viewer.id), eq(favorites.seriesId, seriesId)));
  }
  return true;
}

export async function isFavorite(viewer: Viewer, seriesId: string) {
  if (!viewer) return false;
  const found = await getDb()
    .select({ id: favorites.seriesId })
    .from(favorites)
    .where(and(eq(favorites.userId, viewer.id), eq(favorites.seriesId, seriesId)));
  return found.length > 0;
}
