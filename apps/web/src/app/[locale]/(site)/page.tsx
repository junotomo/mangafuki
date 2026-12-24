import { Button, SeriesCard } from 'mangafuki-ds';
import type { Locale } from 'next-intl';
import { getFormatter, getTranslations, setRequestLocale } from 'next-intl/server';
import { headers } from 'next/headers';
import { getViewer } from '@/catalog/access';
import styles from '@/catalog/catalog.module.css';
import { allLanguages, Languages } from '@/catalog/Languages';
import { listCatalog, listLatest } from '@/catalog/queries';
import { Banner, type Slide } from '@/home/Banner';
import home from '@/home/home.module.css';
import { TopTen } from '@/home/TopTen';
import { Link } from '@/i18n/navigation';
import { ChapterLink } from '@/reading/ChapterLink';
import { periodStarts } from '@/reading/periods';
import { listMostPopular, listMostRead } from '@/reading/popularity';
import { listVisited } from '@/reading/server';

const BANNER = 6;
const TOP = 10;
const UPCOMING = 24;

export default async function HomePage({ params }: PageProps<'/[locale]'>) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const t = await getTranslations('Home');
  const series = await getTranslations('Series');
  const format = await getFormatter();
  const viewer = await getViewer(await headers());
  const now = new Date();
  const since = periodStarts(now);
  const [latest, visited, catalog, popular, week, month, year] = await Promise.all([
    listLatest(viewer, 12),
    listVisited(viewer, 4),
    listCatalog(viewer),
    listMostPopular(viewer, BANNER),
    listMostRead(viewer, since.week, TOP),
    listMostRead(viewer, since.month, TOP),
    listMostRead(viewer, since.year, TOP),
  ]);
  const slides = popular.flatMap(({ id }): Slide[] => {
    const item = catalog.find((other) => other.id === id);
    const number = item?.last?.number ?? item?.firstChapter;
    if (!item || number == null) return [];
    const { title, description, languages, last } = item;
    return [{ id, title, description, languages, number, started: last !== null }];
  });
  const upcoming = catalog
    .filter(({ firstChapter }) => firstChapter === null)
    .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
    .slice(0, UPCOMING);
  return (
    <>
      <h1 className={slides.length > 0 ? home.srOnly : undefined}>{t('title')}</h1>
      <Banner slides={slides} />
      {visited.length > 0 && (
        <>
          <h2>{t('visited')}</h2>
          <ul className={styles.visited}>
            {visited.map(({ id, title, number, readAt }) => (
              <li key={id}>
                <img className={styles.cover} src={`/api/capas/${id}`} alt="" />
                <div>
                  <h3>
                    <Link href={`/manga/${id}`}>{title}</Link>
                  </h3>
                  <span className={styles.muted}>{format.relativeTime(readAt, now)}</span>
                  <Button asChild size="sm">
                    <ChapterLink series={id} number={number} aria-label={t('resume', { title, number })}>
                      {series('short', { number })}
                    </ChapterLink>
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
      {catalog.length === 0 && <p>{t('empty')}</p>}
      {latest.length > 0 && (
        <div className={home.columns}>
          <section className={home.latest}>
            <h2>{t('latest')}</h2>
            <ul className={styles.updates}>
              {latest.map(({ id, title, originalTitle, chapters }) => (
                <li key={id} className={styles.update}>
                  {/* O título ao lado já é o link com nome. */}
                  <Link href={`/manga/${id}`} tabIndex={-1} aria-hidden="true">
                    <img className={styles.cover} src={`/api/capas/${id}`} alt="" loading="lazy" />
                  </Link>
                  <div>
                    <h3>
                      <Link href={`/manga/${id}`}>{title}</Link>
                    </h3>
                    {originalTitle && (
                      <p className={styles.muted} lang="ja">
                        {originalTitle}
                      </p>
                    )}
                    <Languages languages={allLanguages(chapters)} />
                    <ul className={styles.recent}>
                      {chapters.slice(0, 3).map(({ number, createdAt }) => (
                        <li key={number}>
                          <ChapterLink series={id} number={number}>
                            {series('short', { number })}
                          </ChapterLink>
                          <span className={styles.muted}>{format.relativeTime(createdAt, now)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </li>
              ))}
            </ul>
          </section>
          <TopTen ranking={{ week, month, year }} />
        </div>
      )}
      {upcoming.length > 0 && (
        <section className={home.upcoming} aria-labelledby="para-conhecer">
          <h2 id="para-conhecer">{t('upcoming')}</h2>
          <div className={home.cards}>
            {upcoming.map(({ id, title, originalTitle }) => (
              <SeriesCard
                key={id}
                title={<Link href={`/manga/${id}`}>{title}</Link>}
                headingLevel={3}
                coverSrc={`/api/capas/${id}`}
              >
                {originalTitle && <span lang="ja">{originalTitle}</span>}
              </SeriesCard>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
