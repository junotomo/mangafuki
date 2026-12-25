import { DESCRIPTION_MAX, type Genre, isGenre, TITLE_MAX } from './rules';

/** Dados de um mangá encontrado no MangaDex, para preencher o formulário. */
export interface Reference {
  id: string;
  title: string;
  originalTitle: string;
  authors: string;
  description: string;
  genres: Genre[];
  year: number | null;
  /** Nome do arquivo da capa no MangaDex. */
  coverFile: string | null;
}

type Json = Record<string, unknown>;
const isObject = (value: unknown): value is Json => typeof value === 'object' && value !== null;
export const object = (value: unknown): Json => (isObject(value) ? value : {});
export const list = (value: unknown): Json[] => (Array.isArray(value) ? value.filter(isObject) : []);
export const text = (value: unknown, max = TITLE_MAX) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

const UUID = /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i;
export const isReferenceId = (value: unknown): value is string => typeof value === 'string' && UUID.test(value);
/** O nome entra em um endereço, então não pode ter barras. */
export const isCoverFile = (value: unknown): value is string =>
  typeof value === 'string' && /^[\w-]{1,100}\.(jpe?g|png|webp|gif)$/i.test(value);

/** Tira a formatação da sinopse e os links que vêm depois de uma linha. */
const plain = (markdown: string) =>
  (markdown.split(/\n[ \t]*(?:-{3,}|\*{3,}|_{3,})[ \t]*(?:\r?\n|$)/)[0] ?? '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\*{2,}|_{2,}/g, '');

/** Lê a resposta da busca do MangaDex. Devolve `null` se ela não tiver o formato esperado. */
export function readReferences(body: unknown): Reference[] | null {
  const data = object(body).data;
  if (!Array.isArray(data)) return null;
  return list(data).flatMap(({ id, attributes, relationships }) => {
    const work = object(attributes);
    const names = object(work.title);
    const title = text(names.en) || text(Object.values(names)[0]);
    if (!isReferenceId(id) || !title) return [];
    const related = (type: string) =>
      list(relationships)
        .filter((other) => other.type === type)
        .map((other) => object(other.attributes));
    const people = [...related('author'), ...related('artist')].map(({ name }) => text(name)).filter(Boolean);
    const tags = list(work.tags).map((tag) => text(object(object(tag.attributes).name).en));
    const descriptions = object(work.description);
    const coverFile = related('cover_art')[0]?.fileName;
    return {
      id,
      title,
      originalTitle: text(list(work.altTitles).find(({ ja }) => ja)?.ja),
      authors: text([...new Set(people)].join(', ')),
      description: text(plain(text(descriptions['pt-br'], 10_000) || text(descriptions.en, 10_000)), DESCRIPTION_MAX),
      genres: [...new Set([...tags, text(work.publicationDemographic)])]
        .map((name) => name.toLowerCase().replaceAll("'", '').replaceAll(' ', '-'))
        .filter(isGenre),
      year: typeof work.year === 'number' ? work.year : null,
      coverFile: isCoverFile(coverFile) ? coverFile : null,
    };
  });
}

/** Lê as notas das obras. A média ponderada é a que o MangaDex mostra. */
export function readRatings(body: unknown): Map<string, number> {
  const found = Object.entries(object(object(body).statistics)).flatMap(([id, statistics]): [string, number][] => {
    const rating = object(object(statistics).rating).bayesian;
    return typeof rating === 'number' && rating >= 1 && rating <= 10 ? [[id, rating]] : [];
  });
  return new Map(found);
}

/** Números dos capítulos em todos os idiomas. Um volume ou uma lista vazia pode vir como `[]`. */
export function readChapterNumbers(body: unknown): number[] {
  const numbers = Object.values(object(object(body).volumes))
    .flatMap((volume) => Object.values(object(object(volume).chapters)))
    .map((item) => text(object(item).chapter))
    .filter((number) => /^\d{1,5}(\.\d{1,2})?$/.test(number))
    .map(Number);
  return [...new Set(numbers)];
}

/** Acha o maior número da lista. */
export function readLastChapter(body: unknown): number | null {
  const numbers = readChapterNumbers(body);
  return numbers.length > 0 ? Math.max(...numbers) : null;
}
