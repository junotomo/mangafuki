'use client';

import { SegmentedControl } from 'mangafuki-ds';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Link } from '@/i18n/navigation';
import { type Period, periods } from '@/reading/periods';
import type { Ranked } from '@/reading/popularity';
import styles from './home.module.css';

/** Mais lidos da semana, do mês e do ano. Um período sem leituras não aparece. */
export function TopTen({ ranking }: { ranking: Record<Period, Ranked[]> }) {
  const t = useTranslations('TopTen');
  const available = periods.filter((period) => ranking[period].length > 0);
  const [chosen, setChosen] = useState<Period>('week');
  const period = available.includes(chosen) ? chosen : available[0];
  if (!period) return null;
  return (
    <section className={styles.top} aria-labelledby="top10">
      <h2 id="top10">{t('title')}</h2>
      <SegmentedControl
        className={styles.periods}
        label={t('period')}
        value={period}
        onValueChange={setChosen}
        options={available.map((value) => ({ value, label: t(value) }))}
      />
      <ol>
        {ranking[period].map(({ id, title, readers }, index) => (
          <li key={id}>
            <span className={styles.position} aria-hidden="true">
              {index + 1}
            </span>
            <img src={`/api/capas/${id}`} alt="" loading="lazy" />
            <div>
              <h3>
                <Link href={`/manga/${id}`}>{title}</Link>
              </h3>
              <p>{t('readers', { count: readers })}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
