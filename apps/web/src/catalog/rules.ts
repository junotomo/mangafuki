/** Idiomas em que um capítulo pode ser enviado. */
export const pageLanguages = ['ja', 'en'] as const;
export type PageLanguage = (typeof pageLanguages)[number];
export const isPageLanguage = (value: unknown): value is PageLanguage =>
  pageLanguages.some((language) => language === value);

/** Um capítulo só em japonês é Raw. Com páginas em inglês, é Translated. */
export const chapterState = (languages: readonly PageLanguage[]) =>
  languages.includes('en') ? 'translated' : 'raw';

/** Gêneros de um mangá, com os nomes do MangaDex. Os quatro últimos dizem o público. */
export const genres = [
  'action',
  'adventure',
  'boys-love',
  'comedy',
  'crime',
  'drama',
  'fantasy',
  'girls-love',
  'historical',
  'horror',
  'isekai',
  'magical-girls',
  'mecha',
  'medical',
  'mystery',
  'philosophical',
  'psychological',
  'romance',
  'sci-fi',
  'slice-of-life',
  'sports',
  'superhero',
  'thriller',
  'tragedy',
  'wuxia',
  'shounen',
  'shoujo',
  'seinen',
  'josei',
] as const;
export type Genre = (typeof genres)[number];
export const isGenre = (value: unknown): value is Genre => genres.some((genre) => genre === value);

export const TITLE_MAX = 200;
export const DESCRIPTION_MAX = 2000;
export const ARCHIVE_MAX_BYTES = 200 * 1024 * 1024;
export const IMAGE_MAX_BYTES = 30 * 1024 * 1024;
/** A capa passa pelo site, e a Vercel aceita no máximo 4,5 MB em um pedido. */
export const COVER_MAX_BYTES = 4 * 1024 * 1024;
export const PAGES_MAX = 300;

/** Motivos para recusar um envio. O site mostra um texto para cada um. */
export const uploadProblems = [
  'forbidden',
  'badRequest',
  'noRights',
  'noSeries',
  'tooLarge',
  'corrupt',
  'noImages',
  'tooManyPages',
  'badImage',
  'noCover',
  'exists',
] as const;
export type UploadProblem = (typeof uploadProblems)[number];

/** Aceita `10.5` e `10,5`, com até duas casas. */
export function readChapterNumber(text: string): number | null {
  if (!/^\s*\d{1,5}([.,]\d{1,2})?\s*$/.test(text)) return null;
  return Number(text.trim().replace(',', '.'));
}

/** Tira o número do capítulo do nome do arquivo. Devolve `null` quando não há um. */
export function numberFromFileName(fileName: string): number | null {
  const name = fileName.replace(/\.(cbz|zip)$/i, '').normalize('NFKC');
  const number = String.raw`(\d{1,5}(?:\.\d{1,2})?)(?!\d)`;
  const marked = [
    new RegExp(String.raw`(?:^|[^a-z])(?:chapter|chap|ch|cap[ií]tulo|cap|c|ep|#)[\s._-]*${number}`, 'i'),
    new RegExp(String.raw`第?\s*${number}\s*話`),
  ];
  for (const pattern of marked) {
    const found = name.match(pattern)?.[1];
    if (found) return Number(found);
  }
  const withoutVolume = name.replace(/(^|[^a-z])(?:volume|vol|v)[\s._-]*\d+/gi, '$1');
  const last = [...withoutVolume.matchAll(new RegExp(String.raw`(?<!\d)${number}`, 'g'))].at(-1)?.[1];
  return last ? Number(last) : null;
}

const byName = new Intl.Collator('en', { numeric: true });

/** Escolhe as imagens de um arquivo compactado, na ordem de leitura: 2 vem antes de 10. */
export function pageNames(names: readonly string[]): string[] {
  return names
    .filter((name) => /\.(jpe?g|png|webp)$/i.test(name) && !/(^|\/)(__MACOSX\/|\.)/.test(name))
    .sort(byName.compare);
}
