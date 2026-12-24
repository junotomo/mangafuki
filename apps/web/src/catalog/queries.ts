import 'server-only';
import { asc, eq } from 'drizzle-orm';
import { getDb } from '@/db';
import { chapters, editions, pages, series } from '@/db/schema';
import { canRead, type Viewer } from './access';
import type { PageLanguage } from './rules';

export interface SeriesOption {
  id: string;
  title: string;
  /** Capítulos que já existem, para avisar antes de repetir um. */
  chapters: { number: number; language: PageLanguage }[];
}

export async function listSeriesOptions(viewer: Viewer): Promise<SeriesOption[]> {
  if (!canRead(viewer)) return [];
  const rows = await getDb()
    .select({
      id: series.id,
      title: series.title,
      number: chapters.number,
      language: editions.language,
    })
    .from(series)
    .leftJoin(chapters, eq(chapters.seriesId, series.id))
    .leftJoin(editions, eq(editions.chapterId, chapters.id))
    .orderBy(asc(series.title), asc(series.id));
  const options = new Map<string, SeriesOption>();
  for (const { id, title, number, language } of rows) {
    const option = options.get(id) ?? { id, title, chapters: [] };
    if (number !== null && language) option.chapters.push({ number, language });
    options.set(id, option);
  }
  return [...options.values()];
}

/** Arquivo de uma página, para quem pode ver o catálogo. */
export async function findPageFile(id: string, viewer: Viewer) {
  if (!canRead(viewer)) return null;
  const [page] = await getDb()
    .select({ key: pages.storageKey, contentType: pages.contentType })
    .from(pages)
    .where(eq(pages.id, id));
  return page ?? null;
}

export async function findCoverFile(seriesId: string, viewer: Viewer) {
  if (!canRead(viewer)) return null;
  const [cover] = await getDb()
    .select({ key: series.coverKey, contentType: series.coverType })
    .from(series)
    .where(eq(series.id, seriesId));
  return cover ?? null;
}
