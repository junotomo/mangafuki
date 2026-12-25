'use client';

import { Button } from 'mangafuki-ds';
import { useFormatter, useTranslations } from 'next-intl';
import { useState } from 'react';
import styles from '@/catalog/catalog.module.css';
import { type OfficialChapters, siteName } from '@/catalog/official';
import { Icon } from '@/components/Icon';

const STEP = 50;

/** Capítulos que se leem no site da editora. Aparecem aos poucos, porque uma obra pode ter mais de mil. */
export function OfficialList({ work, chapters }: OfficialChapters) {
  const t = useTranslations('Official');
  const tSeries = useTranslations('Series');
  const format = useFormatter();
  const [newest, setNewest] = useState(true);
  const [limit, setLimit] = useState(STEP);
  const hasLinks = work !== null || chapters.some(({ url }) => url);
  return (
    <>
      <div className={styles.bar}>
        <p className={styles.muted}>{t(hasLinks ? 'about' : 'noSite')}</p>
        <Button size="sm" onClick={() => setNewest(!newest)}>
          <Icon name="order" />
          {tSeries(newest ? 'newest' : 'oldest')}
        </Button>
      </div>
      <ul className={styles.rows}>
        {(newest ? chapters : chapters.toReversed()).slice(0, limit).map(({ number, title, date, url }) => {
          const href = url || work;
          const about = (
            <span>
              <strong>{title ? tSeries('chapterWithTitle', { number, title }) : tSeries('chapter', { number })}</strong>
              {date && (
                <span className={styles.muted}>
                  {format.dateTime(new Date(date), { dateStyle: 'medium', timeZone: 'UTC' })}
                </span>
              )}
            </span>
          );
          return (
            <li key={number}>
              {href ? (
                <a className={styles.row} href={href} target="_blank" rel="noreferrer">
                  {about}
                  <span className={styles.tag}>
                    {t(url ? 'chapter' : 'work', { site: siteName(href) ?? '' })}
                    <span className={styles.srOnly}>{t('newTab')}</span>
                  </span>
                </a>
              ) : (
                <div className={styles.row}>{about}</div>
              )}
            </li>
          );
        })}
      </ul>
      {chapters.length > limit && (
        <Button onClick={() => setLimit(limit + STEP)}>{t('more', { count: chapters.length - limit })}</Button>
      )}
    </>
  );
}
