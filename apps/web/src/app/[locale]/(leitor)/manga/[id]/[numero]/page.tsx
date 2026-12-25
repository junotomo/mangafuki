import type { Metadata } from 'next';
import type { Locale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { cookies, headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { hasGoogle } from '@/auth/server';
import { getViewer } from '@/catalog/access';
import { findChapterPages, findSeries } from '@/catalog/queries';
import { isPageLanguage, readChapterNumber } from '@/catalog/rules';
import { readPreferences } from '@/preferences/server';
import { DEFAULT_LANGUAGE, LANGUAGE_COOKIE, MODE_COOKIE } from '@/reading/choices';
import { Reader } from './Reader';

type Props = PageProps<'/[locale]/manga/[id]/[numero]'>;

const load = cache(async (id: string, numero: string) => {
  const viewer = await getViewer(await headers());
  const series = await findSeries(id, viewer);
  const number = readChapterNumber(numero);
  const index = series?.chapters.findIndex((chapter) => chapter.number === number) ?? -1;
  if (!series || index < 0) notFound();
  return { viewer, series, index };
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id, numero } = await params;
  const { series, index } = await load(id, numero);
  const t = await getTranslations('Series');
  return { title: `${t('short', { number: series.chapters[index]?.number ?? 0 })}, ${series.title}` };
}

export default async function ReaderPage({ params }: Props) {
  const { locale, id, numero } = await params;
  setRequestLocale(locale as Locale);
  const { viewer, series, index } = await load(id, numero);
  const chapter = series.chapters[index] ?? notFound();
  const jar = await cookies();
  const chosen = jar.get(LANGUAGE_COOKIE)?.value;
  const [pages, saved] = await Promise.all([
    findChapterPages(id, chapter.number, viewer),
    // Em um aparelho novo, vale a preferência da conta.
    !isPageLanguage(chosen) && viewer ? readPreferences(viewer.id) : null,
  ]);
  return (
      <Reader
        // Cada capítulo começa na primeira página.
        key={chapter.number}
        series={{ id, title: series.title, leftToRight: series.leftToRight }}
        chapters={series.chapters.map(({ number, title }) => ({ number, title }))}
        index={index}
        pages={pages}
        preferred={isPageLanguage(chosen) ? chosen : (saved?.readingLanguage ?? DEFAULT_LANGUAGE)}
        initialMode={jar.get(MODE_COOKIE)?.value === 'scroll' ? 'scroll' : 'page'}
        google={hasGoogle()}
      />
  );
}
