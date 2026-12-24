import type { PageLanguage } from './rules';

/** Mangá do jeito que a biblioteca e a busca mostram. */
export interface CatalogItem {
  id: string;
  title: string;
  originalTitle: string | null;
  description: string | null;
  updatedAt: Date;
  /** Nota e último capítulo no MangaDex, se ele informar. */
  mangadexRating: number | null;
  mangadexChapter: number | null;
  chapterCount: number;
  /** `null` se ainda não há capítulo. */
  firstChapter: number | null;
  languages: PageLanguage[];
  /** Último capítulo que a pessoa abriu. */
  last: { number: number; readAt: Date } | null;
  favorite: boolean;
}

export const shows = ['all', 'favorites', 'recent'] as const;
export const languageFilters = ['any', 'en', 'ja'] as const;
export const orders = ['updated', 'title', 'chapters'] as const;

export interface LibraryFilter {
  show: (typeof shows)[number];
  /** `ja` são os mangás que só têm páginas em japonês. */
  language: (typeof languageFilters)[number];
  order: (typeof orders)[number];
}

type Query = Record<string, string | string[] | undefined>;

const pick = <Value extends string>(options: readonly [Value, ...Value[]], value: unknown): Value =>
  options.find((option) => option === value) ?? options[0];

/** Lê o filtro do endereço. Um valor desconhecido vale como o padrão. */
export const readFilter = ({ mostrar, idioma, ordem }: Query): LibraryFilter => ({
  show: pick(shows, mostrar),
  language: pick(languageFilters, idioma),
  order: pick(orders, ordem),
});

/** Só o que difere do padrão entra no endereço. */
export const filterQuery = ({ show, language, order }: LibraryFilter) => ({
  ...(show !== shows[0] && { mostrar: show }),
  ...(language !== languageFilters[0] && { idioma: language }),
  ...(order !== orders[0] && { ordem: order }),
});

const RECENT_MS = 30 * 24 * 60 * 60 * 1000;

export function filterCatalog(
  items: readonly CatalogItem[],
  { show, language, order }: LibraryFilter,
  locale: string,
  now: Date,
): CatalogItem[] {
  const byTitle = new Intl.Collator(locale, { numeric: true });
  const compare = {
    updated: (a: CatalogItem, b: CatalogItem) => b.updatedAt.getTime() - a.updatedAt.getTime(),
    title: (a: CatalogItem, b: CatalogItem) => byTitle.compare(a.title, b.title),
    chapters: (a: CatalogItem, b: CatalogItem) => b.chapterCount - a.chapterCount,
  }[order];
  return items
    .filter(({ last, favorite }) => {
      if (show === 'favorites') return favorite;
      return show === 'all' || (last && now.getTime() - last.readAt.getTime() < RECENT_MS);
    })
    .filter(({ languages }) => language === 'any' || (languages.includes('en') ? 'en' : languages[0]) === language)
    .sort((a, b) => compare(a, b) || byTitle.compare(a.title, b.title));
}

/** Ignora acentos do alfabeto latino, maiúsculas e letras de largura dupla. Os sinais do japonês ficam. */
const flat = (text: string) =>
  text
    .normalize('NFKC')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    // Junta de novo os sinais do japonês, para カ não achar ガ.
    .normalize('NFC')
    .toLowerCase()
    .trim();

/** Procura pelo título ou pelo título original. Os que começam com o texto vêm antes. */
export function searchCatalog(items: readonly CatalogItem[], text: string, limit: number): CatalogItem[] {
  const wanted = flat(text);
  if (!wanted) return [];
  const names = ({ title, originalTitle }: CatalogItem) => [flat(title), flat(originalTitle ?? '')];
  const starts = (item: CatalogItem) => names(item).some((name) => name.startsWith(wanted));
  return items
    .filter((item) => names(item).some((name) => name.includes(wanted)))
    .sort((a, b) => Number(starts(b)) - Number(starts(a)) || a.title.localeCompare(b.title))
    .slice(0, limit);
}
