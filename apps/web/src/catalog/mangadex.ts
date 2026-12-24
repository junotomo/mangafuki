import 'server-only';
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
