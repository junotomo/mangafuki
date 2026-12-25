import 'server-only';
import { and, asc, count, countDistinct, desc, eq, inArray, min, sql } from 'drizzle-orm';
import { validate } from 'uuid';
import { getDb } from '@/db';
import { chapters, editions, favorites, pages, readings, series } from '@/db/schema';
import { canRead, type Viewer } from './access';
import type { CatalogItem } from './library';
import type { Genre, PageLanguage } from './rules';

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

export interface ChapterSummary {
  number: number;
  title: string | null;
  createdAt: Date;
  languages: PageLanguage[];
  /** Páginas da versão em inglês ou, sem ela, da versão em japonês. */
  pageCount: number;
}

export interface SeriesSummary {
  id: string;
  title: string;
  originalTitle: string | null;
  description: string | null;
  authors: string | null;
  genres: Genre[];
  leftToRight: boolean;
  credits: string | null;
  sourceUrl: string | null;
  licenseUrl: string | null;
  mangadexId: string | null;
  mangadexRating: number | null;
  mangadexChapter: number | null;
  /** Do mais novo para o mais antigo. */
  chapters: ChapterSummary[];
}

const summary = {
  id: series.id,
  title: series.title,
  originalTitle: series.originalTitle,
  description: series.description,
  authors: series.authors,
  genres: series.genres,
  leftToRight: series.leftToRight,
  credits: series.credits,
  sourceUrl: series.sourceUrl,
  licenseUrl: series.licenseUrl,
  mangadexId: series.mangadexId,
  mangadexRating: series.mangadexRating,
  mangadexChapter: series.mangadexChapter,
};

async function withChapters(found: Omit<SeriesSummary, 'chapters'>[]): Promise<SeriesSummary[]> {
  if (found.length === 0) return [];
  const rows = await getDb()
    .select({
      id: chapters.id,
      seriesId: chapters.seriesId,
      number: chapters.number,
      title: chapters.title,
      createdAt: chapters.createdAt,
      language: editions.language,
      pageCount: count(pages.id),
    })
    .from(chapters)
    .innerJoin(editions, eq(editions.chapterId, chapters.id))
    .innerJoin(pages, eq(pages.editionId, editions.id))
    .where(
      inArray(
        chapters.seriesId,
        found.map(({ id }) => id),
      ),
    )
    .groupBy(chapters.id, editions.id)
    .orderBy(desc(chapters.number));
  const byId = new Map<string, ChapterSummary & { seriesId: string }>();
  for (const { id, language, pageCount, ...chapter } of rows) {
    const current = byId.get(id) ?? { ...chapter, languages: [], pageCount };
    current.languages.push(language);
    if (language === 'en') current.pageCount = pageCount;
    byId.set(id, current);
  }
  const all = [...byId.values()];
  return found.map((item) => ({
    ...item,
    chapters: all.filter((chapter) => chapter.seriesId === item.id),
  }));
}

export async function findSeries(id: string, viewer: Viewer): Promise<SeriesSummary | null> {
  if (!canRead(viewer) || !validate(id)) return null;
  const found = await getDb().select(summary).from(series).where(eq(series.id, id));
  return (await withChapters(found))[0] ?? null;
}

/** Mangás com capítulo, do atualizado há menos tempo para o mais antigo. */
export async function listLatest(viewer: Viewer, limit: number): Promise<SeriesSummary[]> {
  if (!canRead(viewer)) return [];
  const found = await getDb()
    .select(summary)
    .from(series)
    .where(inArray(series.id, getDb().select({ id: chapters.seriesId }).from(chapters)))
    .orderBy(desc(series.updatedAt))
    .limit(limit);
  return withChapters(found);
}

export interface PageImage {
  id: string;
  width: number;
  height: number;
}

/** Páginas de um capítulo, por idioma e na ordem de leitura. */
export async function findChapterPages(
  seriesId: string,
  number: number,
  viewer: Viewer,
): Promise<Partial<Record<PageLanguage, PageImage[]>>> {
  if (!canRead(viewer)) return {};
  const rows = await getDb()
    .select({ language: editions.language, id: pages.id, width: pages.width, height: pages.height })
    .from(pages)
    .innerJoin(editions, eq(pages.editionId, editions.id))
    .innerJoin(chapters, eq(editions.chapterId, chapters.id))
    .where(and(eq(chapters.seriesId, seriesId), eq(chapters.number, number)))
    .orderBy(asc(pages.position));
  const result: Partial<Record<PageLanguage, PageImage[]>> = {};
  for (const { language, ...page } of rows) (result[language] ??= []).push(page);
  return result;
}

/** Todos os mangás, mesmo os que ainda não têm capítulo. O catálogo é de um administrador só, então cabe em uma lista. */
export async function listCatalog(viewer: Viewer): Promise<CatalogItem[]> {
  if (!canRead(viewer)) return [];
  const db = getDb();
  const [rows, read, liked] = await Promise.all([
    db
      .select({
        id: series.id,
        title: series.title,
        originalTitle: series.originalTitle,
        description: series.description,
        updatedAt: series.updatedAt,
        mangadexRating: series.mangadexRating,
        mangadexChapter: series.mangadexChapter,
        chapterCount: countDistinct(chapters.id),
        firstChapter: min(chapters.number),
        languages: sql<PageLanguage[]>`array_remove(array_agg(distinct ${editions.language}), null)`,
      })
      .from(series)
      .leftJoin(chapters, eq(chapters.seriesId, series.id))
      .leftJoin(editions, eq(editions.chapterId, chapters.id))
      .groupBy(series.id),
    viewer
      ? db
          .select({ seriesId: readings.seriesId, number: chapters.number, readAt: readings.readAt })
          .from(readings)
          .innerJoin(chapters, eq(readings.chapterId, chapters.id))
          .where(eq(readings.userId, viewer.id))
      : [],
    viewer
      ? db.select({ id: favorites.seriesId }).from(favorites).where(eq(favorites.userId, viewer.id))
      : [],
  ]);
  const last = new Map(read.map(({ seriesId, ...reading }) => [seriesId, reading]));
  return rows.map((row) => ({
    ...row,
    firstChapter: row.firstChapter === null ? null : Number(row.firstChapter),
    last: last.get(row.id) ?? null,
    favorite: liked.some(({ id }) => id === row.id),
  }));
}
