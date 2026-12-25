import 'server-only';
import type { Locale } from 'next-intl';
import { unstable_cache } from 'next/cache';
import { mergeChapters, type OfficialChapters, readWorkLink } from './official';
import { type Reference, readLastChapter, readRatings, readReferences } from './references';
import { COVER_MAX_BYTES } from './rules';

// Os testes trocam os dois endereços.
const API = process.env.MANGADEX_URL || 'https://api.mangadex.org';
const COVERS = process.env.MANGADEX_COVERS_URL || 'https://uploads.mangadex.org/covers';
const DAY_S = 24 * 60 * 60;

/** O MangaDex pede um User-Agent verdadeiro e aceita cerca de 5 pedidos por segundo. */
async function get(url: string, cache: RequestInit = { next: { revalidate: DAY_S } }) {
  const response = await fetch(url, {
    headers: { 'User-Agent': 'MangaFuki' },
    signal: AbortSignal.timeout(8000),
    ...cache,
  });
  if (!response.ok) throw new Error(`O MangaDex respondeu ${response.status}.`);
  return response;
}

/** Procura obras pelo nome. Devolve `null` se o MangaDex não responder. */
export async function searchReferences(text: string): Promise<Reference[] | null> {
  const params = new URLSearchParams({ title: text, limit: '10', 'order[relevance]': 'desc' });
  for (const rating of ['safe', 'suggestive']) params.append('contentRating[]', rating);
  for (const type of ['author', 'artist', 'cover_art']) params.append('includes[]', type);
  try {
    return readReferences(await (await get(`${API}/manga?${params}`)).json());
  } catch (error) {
    console.error('A busca no MangaDex falhou.', error);
    return null;
  }
}

/** Notas das obras, pelo id. As obras sem votos ficam de fora. */
export async function fetchRatings(ids: readonly string[]): Promise<Map<string, number>> {
  const params = new URLSearchParams(ids.map((id) => ['manga[]', id]));
  return readRatings(await (await get(`${API}/statistics/manga?${params}`, { cache: 'no-store' })).json());
}

/** Maior número de capítulo que o MangaDex lista, em qualquer idioma. */
export async function fetchLastChapter(id: string): Promise<number | null> {
  return readLastChapter(await (await get(`${API}/manga/${id}/aggregate`, { cache: 'no-store' })).json());
}

/** Idiomas do título e do link de cada capítulo, em ordem de preferência. */
const chapterLanguages: Record<Locale, string[]> = {
  'pt-BR': ['pt-br', 'en'],
  en: ['en'],
  es: ['es-la', 'es', 'en'],
};
const FEED_LIMIT = 500;
const FEED_PAGES_MAX = 6;

/** Lista de capítulos de uma obra, guardada por um dia. As páginas dos capítulos nunca são pedidas. */
const loadChapters = unstable_cache(
  async (id: string, locale: Locale): Promise<OfficialChapters> => {
    // Um pedido por vez, para ficar abaixo do limite do MangaDex.
    const read = async (path: string) => (await get(`${API}/manga/${id}${path}`, { cache: 'no-store' })).json();
    const work = readWorkLink(await read(''));
    const numbers = await read('/aggregate');
    const languages = chapterLanguages[locale];
    const versions: unknown[] = [];
    for (let page = 0; page < FEED_PAGES_MAX; page++) {
      const params = new URLSearchParams({
        limit: String(FEED_LIMIT),
        offset: String(page * FEED_LIMIT),
        'order[chapter]': 'desc',
        includeUnavailable: '1',
      });
      for (const rating of ['safe', 'suggestive']) params.append('contentRating[]', rating);
      for (const language of languages) params.append('translatedLanguage[]', language);
      const { data } = await read(`/feed?${params}`);
      if (!Array.isArray(data)) throw new Error('O MangaDex mudou a lista de capítulos.');
      versions.push(...data);
      if (data.length < FEED_LIMIT) break;
    }
    return { work, chapters: mergeChapters(numbers, versions, languages) };
  },
  ['mangadex-capitulos-2'],
  { revalidate: DAY_S },
);

/** Devolve `null` se o MangaDex não responder. */
export async function listOfficialChapters(id: string, locale: Locale): Promise<OfficialChapters | null> {
  try {
    return await loadChapters(id, locale);
  } catch (error) {
    console.error('Os capítulos do MangaDex não vieram.', error);
    return null;
  }
}

/** Baixa a capa com 512 pixels de largura. Quem chama já conferiu `id` e `file`. */
export async function fetchCover(id: string, file: string): Promise<Buffer | null> {
  try {
    const response = await get(`${COVERS}/${id}/${file}.512.jpg`);
    const bytes = Buffer.from(await response.arrayBuffer());
    return bytes.length > COVER_MAX_BYTES ? null : bytes;
  } catch (error) {
    console.error('A capa do MangaDex não veio.', error);
    return null;
  }
}
