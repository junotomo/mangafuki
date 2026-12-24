import { Button, SeriesCard } from 'mangafuki-ds';
import type { Metadata } from 'next';
import type { Locale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { headers } from 'next/headers';
import { getViewer } from '@/catalog/access';
import { Languages } from '@/catalog/Languages';
import { filterCatalog, readFilter } from '@/catalog/library';
import { listCatalog } from '@/catalog/queries';
import { Link } from '@/i18n/navigation';
import { ChapterLink } from '@/reading/ChapterLink';
import { Filters } from './Filters';
import styles from './library.module.css';

type Props = PageProps<'/[locale]/biblioteca'>;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale, namespace: 'Library' });
  return { title: t('title') };
}

export default async function LibraryPage({ params, searchParams }: Props) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const t = await getTranslations('Library');
  const tSeries = await getTranslations('Series');
  const viewer = await getViewer(await headers());
  const filter = readFilter(await searchParams);
  // Sem conta não há favoritos nem histórico, então o filtro também não aparece.
  if (!viewer) filter.show = 'all';
  const catalog = await listCatalog(viewer);
  const items = filterCatalog(catalog, filter, locale, new Date());
  if (catalog.length === 0) {
    const home = await getTranslations('Home');
    return (
      <>
        <h1>{t('title')}</h1>
        <p>{home('empty')}</p>
      </>
    );
  }
  return (
    <>
      <div className={styles.bar}>
        <h1>{t('title')}</h1>
        <p className={styles.muted} role="status">
          {t('count', { count: items.length })}
        </p>
      </div>
      <Filters filter={filter} signedIn={viewer !== null} />
      {items.length === 0 && (
        <div className={styles.empty}>
          <p>{t('none')}</p>
          <Button asChild>
            <Link href="/biblioteca">{t('clear')}</Link>
          </Button>
        </div>
      )}
      <div className={styles.grid}>
        {items.map(({ id, title, originalTitle, chapterCount, firstChapter, languages, last }) => {
          const number = last?.number ?? firstChapter;
          const action = number !== null && tSeries(last ? 'resume' : 'read', { number });
          return (
            <SeriesCard
              key={id}
              title={<Link href={`/manga/${id}`}>{title}</Link>}
              headingLevel={2}
              coverSrc={`/api/capas/${id}`}
            >
              {originalTitle && <span lang="ja">{originalTitle}</span>}
              <span>{t('chapters', { count: chapterCount })}</span>
              <Languages languages={languages} />
              {number !== null && (
                <Button asChild size="sm" className={styles.read}>
                  <ChapterLink series={id} number={number} aria-label={`${action}, ${title}`}>
                    {action}
                  </ChapterLink>
                </Button>
              )}
            </SeriesCard>
          );
        })}
      </div>
    </>
  );
}
