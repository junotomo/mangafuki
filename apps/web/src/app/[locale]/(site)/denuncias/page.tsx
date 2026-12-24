import type { Metadata } from 'next';
import type { Locale } from 'next-intl';
import { getFormatter, getTranslations, setRequestLocale } from 'next-intl/server';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { canManage, getViewer } from '@/catalog/access';
import { countReported, listReported } from '@/comments/reports';
import { Link } from '@/i18n/navigation';
import { ReportActions } from './ReportActions';
import styles from './reports.module.css';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Reports');
  return { title: t('title') };
}

/** Comentários denunciados. Só o administrador vê. */
export default async function ReportsPage({ params }: PageProps<'/[locale]/denuncias'>) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const viewer = await getViewer(await headers());
  if (!canManage(viewer)) notFound();
  const t = await getTranslations('Reports');
  const tSeries = await getTranslations('Series');
  const comments = await getTranslations('Comments');
  const format = await getFormatter();
  const now = new Date();
  const [total, reported] = await Promise.all([countReported(viewer), listReported(viewer)]);
  return (
    <>
      <div>
        <h1 id="denuncias" className={styles.title} tabIndex={-1}>
          {t('title')}
        </h1>
        <p className={styles.muted} role="status">
          {t('waiting', { count: total })}
        </p>
      </div>
      <ul className={styles.list}>
        {reported.map((item) => (
          <li key={item.id}>
            <article className={styles.box} aria-labelledby={`autor-${item.id}`}>
              <div className={styles.bar}>
                <h2 id={`autor-${item.id}`}>{t('by', { author: item.author })}</h2>
                <strong className={styles.count}>{t('count', { count: item.reports })}</strong>
              </div>
              <p className={styles.muted}>
                <Link href={`/manga/${item.seriesId}${item.number === null ? '' : `/${item.number}`}`}>
                  {item.title}
                  {item.number !== null && `, ${tSeries('short', { number: item.number })}`}
                </Link>{' '}
                {format.relativeTime(item.createdAt, now)}
              </p>
              {item.spoiler && <p className={styles.muted}>{comments('spoiler')}</p>}
              <p className={styles.text}>{item.text}</p>
              <ReportActions id={item.id} author={item.author} />
            </article>
          </li>
        ))}
      </ul>
      {total > reported.length && <p className={styles.muted}>{t('more')}</p>}
    </>
  );
}
