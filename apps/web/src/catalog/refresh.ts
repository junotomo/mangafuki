import 'server-only';
import { setTimeout as wait } from 'node:timers/promises';
import { and, eq, inArray, isNotNull, isNull, lt, or } from 'drizzle-orm';
import { getDb } from '@/db';
import { series } from '@/db/schema';
import { fetchLastChapter, fetchRatings } from './mangadex';

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
/** Mangás atualizados por visita. Os outros ficam para a próxima. */
const BATCH = 50;
/** Fica abaixo dos 5 pedidos por segundo que o MangaDex aceita. */
const PAUSE_MS = 300;
const FAILURES_MAX = 3;

/** Busca a nota e o último capítulo dos mangás conferidos há mais de um dia. Roda depois da resposta. */
export async function refreshFromMangadex() {
  const db = getDb();
  const now = Date.now();
  const old = and(
    isNotNull(series.mangadexId),
    or(isNull(series.mangadexCheckedAt), lt(series.mangadexCheckedAt, new Date(now - DAY_MS))),
  );
  // Reserva os mangás por uma hora, para duas visitas não pedirem o mesmo. Se falhar, tenta de novo depois disso.
  const claimed = await db
    .update(series)
    .set({ mangadexCheckedAt: new Date(now - DAY_MS + HOUR_MS) })
    .where(and(old, inArray(series.id, db.select({ id: series.id }).from(series).where(old).limit(BATCH))))
    .returning({ id: series.id, mangadexId: series.mangadexId });
  const works = claimed.flatMap(({ id, mangadexId }) => (mangadexId ? [{ id, mangadexId }] : []));
  if (works.length === 0) return;
  try {
    const ratings = await fetchRatings(works.map(({ mangadexId }) => mangadexId));
    let failures = 0;
    for (const { id, mangadexId } of works) {
      await wait(PAUSE_MS);
      try {
        const mangadexChapter = await fetchLastChapter(mangadexId);
        await db
          .update(series)
          .set({ mangadexRating: ratings.get(mangadexId) ?? null, mangadexChapter, mangadexCheckedAt: new Date() })
          .where(eq(series.id, id));
      } catch (error) {
        if (++failures === FAILURES_MAX) throw error;
        console.error(`O último capítulo de ${mangadexId} não veio.`, error);
      }
    }
  } catch (error) {
    console.error('As notas do MangaDex não vieram.', error);
  }
}
