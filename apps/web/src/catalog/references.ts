import { type Genre, isGenre, TITLE_MAX } from './rules';

/** Dados de um mangá encontrado na Jikan, para preencher o formulário. */
export interface Reference {
  id: number;
  title: string;
  originalTitle: string;
  authors: string;
  genres: Genre[];
  year: number | null;
  /** Página da obra no MyAnimeList. */
  url: string | null;
}

type Json = Record<string, unknown>;
const list = (value: unknown): Json[] =>
  Array.isArray(value) ? value.filter((item) => typeof item === 'object' && item !== null) : [];
const text = (value: unknown) => (typeof value === 'string' ? value.trim().slice(0, TITLE_MAX) : '');

/** O MyAnimeList escreve "Sobrenome, Nome". */
const personName = (name: string) => name.split(',').map((part) => part.trim()).reverse().join(' ').trim();

/** Lê a resposta da busca da Jikan. Devolve `null` se ela não tiver o formato esperado. */
export function readReferences(body: unknown): Reference[] | null {
  const data = (body as { data?: unknown } | null)?.data;
  if (!Array.isArray(data)) return null;
  return list(data).flatMap((work) => {
    const titleOf = (type: string) => text(list(work.titles).find((title) => title.type === type)?.title);
    const title = titleOf('English') || titleOf('Default');
    // A busca também traz romances, que não têm páginas de mangá.
    if (!Number.isInteger(work.mal_id) || !title || /novel/i.test(text(work.type))) return [];
    const from = text((work.published as Json | null | undefined)?.from);
    const url = text(work.url);
    return {
      id: work.mal_id as number,
      title,
      originalTitle: titleOf('Japanese'),
      authors: text(list(work.authors).map(({ name }) => personName(text(name))).filter(Boolean).join(', ')),
      genres: [...list(work.genres), ...list(work.demographics)]
        .map(({ name }) => text(name).toLowerCase().replaceAll(' ', '-'))
        .filter(isGenre),
      year: Number(/^\d{4}/.exec(from)?.[0]) || null,
      url: url.startsWith('https://myanimelist.net/') ? url : null,
    };
  });
}
