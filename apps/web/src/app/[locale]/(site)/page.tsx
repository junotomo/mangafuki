import { Button } from 'mangafuki-ds';
import type { Locale } from 'next-intl';
import { getFormatter, getTranslations, setRequestLocale } from 'next-intl/server';
import { headers } from 'next/headers';
import { getViewer } from '@/catalog/access';
import styles from '@/catalog/catalog.module.css';
import { allLanguages, Languages } from '@/catalog/Languages';
import { listLatest } from '@/catalog/queries';
import { Link } from '@/i18n/navigation';
import { ChapterLink } from '@/reading/ChapterLink';
import { listVisited } from '@/reading/server';

export default async function HomePage({ params }: PageProps<'/[locale]'>) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const t = await getTranslations('Home');
  const series = await getTranslations('Series');
  const format = await getFormatter();
  const viewer = await getViewer(await headers());
  const [latest, visited] = await Promise.all([listLatest(viewer, 12), listVisited(viewer, 4)]);
  const now = new Date();
  return (
    <>
      <h1>{t('title')}</h1>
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
      {latest.length === 0 ? (
        <p>{t('empty')}</p>
      ) : (
        <>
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
        </>
      )}
    </>
  );
}
