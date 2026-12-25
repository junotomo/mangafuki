import { list, object, readChapterNumbers, text } from './references';
import { readChapterNumber } from './rules';

/** Capítulo que se lê fora do site. */
export interface OfficialChapter {
  number: number;
  title: string;
  /** Quando o capítulo entrou no MangaDex, em ISO. Vazio se ele não informar. */
  date: string;
  /** Leitura na editora. Vazio se ela não publicar este capítulo de graça. */
  url: string;
}

export interface OfficialChapters {
  /** Página oficial da obra: a edição em inglês ou, sem ela, a japonesa. */
  work: string | null;
  /** Do mais novo para o mais antigo. */
  chapters: OfficialChapter[];
}

/** Editoras que publicam capítulos na internet. Um endereço de fora desta lista não vira link. */
const publishers: Record<string, string> = {
  'mangaplus.shueisha.co.jp': 'MANGA Plus',
  'viz.com': 'VIZ',
  'kmanga.kodansha.com': 'K MANGA',
  'global.manga-up.com': 'Manga UP!',
  'comikey.com': 'Comikey',
};

const hostOf = (url: string) => {
  try {
    const { protocol, hostname } = new URL(url);
    return protocol === 'https:' ? hostname.replace(/^www\./, '') : null;
  } catch {
    return null;
  }
};

/** Nome do site que o link abre. */
export const siteName = (url: string) => {
  const host = hostOf(url);
  return host && (publishers[host] ?? host);
};

const isPublisher = (url: string) => Object.hasOwn(publishers, hostOf(url) ?? '');
const isSocial = (url: string) => /^(twitter|x|facebook|instagram)\.com$/.test(hostOf(url) ?? '');

/** Acha o site oficial entre os links da obra. */
export function readWorkLink(body: unknown): string | null {
  const links = object(object(object(object(body).data).attributes).links);
  return [text(links.engtl, 500), text(links.raw, 500)].find((url) => hostOf(url) && !isSocial(url)) ?? null;
}

/**
 * Junta as versões de cada capítulo em uma só. `numbers` lista os capítulos de todos os idiomas, `versions`
 * traz os detalhes e os capítulos já retirados do MangaDex, e `languages` diz a ordem de preferência.
 */
export function mergeChapters(numbers: unknown, versions: unknown, languages: readonly string[]): OfficialChapter[] {
  const byNumber = new Map<number, { language: number; title: string; date: string; url: string }[]>();
  for (const { attributes } of list(versions)) {
    const version = object(attributes);
    const number = readChapterNumber(text(version.chapter));
    const url = text(version.externalUrl, 500);
    const language = languages.indexOf(text(version.translatedLanguage));
    if (number === null || language < 0) continue;
    const same = byNumber.get(number) ?? [];
    same.push({ language, title: text(version.title), date: text(version.readableAt), url: isPublisher(url) ? url : '' });
    byNumber.set(number, same);
  }
  return [...new Set([...readChapterNumbers(numbers), ...byNumber.keys()])]
    .sort((a, b) => b - a)
    .map((number) => {
      // Em cada idioma, o título da editora vem antes.
      const all = (byNumber.get(number) ?? []).sort(
        (a, b) => a.language - b.language || Number(b.url !== '') - Number(a.url !== ''),
      );
      const dates = all.map(({ date }) => date).filter((date) => !Number.isNaN(Date.parse(date)));
      return {
        number,
        title: all.find(({ title }) => title)?.title ?? '',
        date: dates.sort()[0] ?? '',
        url: all.find(({ url }) => url)?.url ?? '',
      };
    });
}
