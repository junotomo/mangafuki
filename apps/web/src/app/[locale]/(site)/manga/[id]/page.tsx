import { Button } from 'mangafuki-ds';
import type { Metadata } from 'next';
import type { Locale } from 'next-intl';
import { getFormatter, getTranslations, setRequestLocale } from 'next-intl/server';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { cache, Suspense } from 'react';
import { hasGoogle } from '@/auth/server';
import { canManage, getViewer } from '@/catalog/access';
import styles from '@/catalog/catalog.module.css';
import { allLanguages, Languages } from '@/catalog/Languages';
import { listOfficialChapters } from '@/catalog/mangadex';
import { findSeries } from '@/catalog/queries';
import { isGenre } from '@/catalog/rules';
import { SeriesComments } from '@/comments/SeriesComments';
import { FavoriteButton } from '@/favorites/FavoriteButton';
import { isFavorite } from '@/favorites/server';
import { Link } from '@/i18n/navigation';
import { ChapterLink } from '@/reading/ChapterLink';
import { lastRead } from '@/reading/server';
import { ChapterList } from './ChapterList';
import { OfficialList } from './OfficialList';
import { RemoveSeries } from './RemoveSeries';

const load = cache(async (id: string) => {
  const viewer = await getViewer(await headers());
  const series = await findSeries(id, viewer);
  return { series: series ?? notFound(), viewer };
});

export async function generateMetadata({ params }: PageProps<'/[locale]/manga/[id]'>): Promise<Metadata> {
  const { series } = await load((await params).id);
  return { title: series.title, description: series.description ?? undefined };
}

/** Capítulos que ainda não estão no site, com o link da leitura oficial. */
async function Official({ mangadexId, locale, here }: { mangadexId: string; locale: Locale; here: number[] }) {
  const t = await getTranslations('Official');
  const found = await listOfficialChapters(mangadexId, locale);
  if (!found) return <p>{t('failed')}</p>;
  const chapters = found.chapters.filter(({ number }) => !here.includes(number));
  if (chapters.length === 0) return null;
  return (
    <>
      {here.length > 0 && <h3>{t('title')}</h3>}
      <OfficialList work={found.work} chapters={chapters} />
    </>
  );
}

export default async function SeriesPage({ params }: PageProps<'/[locale]/manga/[id]'>) {
  const { locale, id } = await params;
  setRequestLocale(locale as Locale);
  const { series, viewer } = await load(id);
  const t = await getTranslations('Series');
  const genreName = await getTranslations('Genres');
  // A lista de gêneros pode mudar, e um nome antigo não teria texto.
  const genres = series.genres.filter(isGenre).map((genre) => genreName(genre));
  const official = await getTranslations('Official');
  const nav = await getTranslations('Nav');
  const format = await getFormatter();
  const now = new Date();
  const [last, favorite] = await Promise.all([lastRead(viewer, id), isFavorite(viewer, id)]);
  const start = last ?? series.chapters.at(-1)?.number;
  return (
    <>
      <section className={styles.work}>
        <img className={styles.cover} src={`/api/capas/${id}`} alt="" />
        <div className={styles.about}>
          <div>
            <h1>{series.title}</h1>
            {series.originalTitle && (
              <p className={styles.muted} lang="ja">
                {series.originalTitle}
              </p>
            )}
          </div>
          {series.description && <p className={styles.description}>{series.description}</p>}
          {(series.authors || genres.length > 0) && (
            <dl className={styles.facts}>
              {series.authors && (
                <div>
                  <dt>{t('authors')}</dt>
                  <dd>{series.authors}</dd>
                </div>
              )}
              {genres.length > 0 && (
                <div>
                  <dt>{t('genres')}</dt>
                  <dd>{genres.join(', ')}</dd>
                </div>
              )}
            </dl>
          )}
          {series.credits && (
            <div className={styles.credits}>
              <p>{series.credits}</p>
              {series.sourceUrl && (
                <a href={series.sourceUrl} target="_blank" rel="noreferrer">
                  {t('source')}
                </a>
              )}
              {series.licenseUrl && (
                <a href={series.licenseUrl} target="_blank" rel="noreferrer">
                  {t('license')}
                </a>
              )}
            </div>
          )}
          <Languages languages={allLanguages(series.chapters)} />
          {(series.chapters.length > 0 || !series.mangadexId) && (
            <p className={styles.muted}>{t(series.leftToRight ? 'chapterCountLeftToRight' : 'chapterCount', { count: series.chapters.length })}</p>
          )}
          <div className={styles.actions}>
            {start !== undefined && (
              <Button asChild variant="primary">
                <ChapterLink series={id} number={start}>
                  {t(last === null ? 'read' : 'resume', { number: start })}
                </ChapterLink>
              </Button>
            )}
            <FavoriteButton series={id} favorite={favorite} signedIn={viewer !== null} google={hasGoogle()} />
          </div>
        </div>
      </section>
      <div className={styles.columns}>
        <section className={styles.chapters} aria-labelledby="capitulos">
          <div className={styles.bar}>
            <h2 id="capitulos" tabIndex={-1}>{t('chapters')}</h2>
            {canManage(viewer) && (
              <div className={styles.actions}>
                <Button asChild size="sm">
                  <Link href={{ pathname: '/adicionar', query: { manga: id } }}>{nav('addChapters')}</Link>
                </Button>
                <RemoveSeries id={id} title={series.title} />
              </div>
            )}
          </div>
          {series.chapters.length > 0 && (
            <ChapterList
              seriesId={id}
              canManage={canManage(viewer)}
              chapters={series.chapters.map(({ createdAt, pageCount, ...chapter }) => ({
                ...chapter,
                // O servidor escreve a data relativa, para a tela não mudar ao carregar.
                info: t('pages', { count: pageCount, when: format.relativeTime(createdAt, now) }),
              }))}
            />
          )}
          {series.mangadexId && (
            <Suspense fallback={<p>{official('loading')}</p>}>
              <Official
                mangadexId={series.mangadexId}
                locale={locale as Locale}
                here={series.chapters.map(({ number }) => number)}
              />
            </Suspense>
          )}
        </section>
        <SeriesComments series={id} google={hasGoogle()} className={styles.talk} />
      </div>
    </>
  );
}
