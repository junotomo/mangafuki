'use client';

import { Button } from 'mangafuki-ds';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Languages } from '@/catalog/Languages';
import type { PageLanguage } from '@/catalog/rules';
import { Icon } from '@/components/Icon';
import { Link } from '@/i18n/navigation';
import { ChapterLink } from '@/reading/ChapterLink';
import styles from './home.module.css';

export interface Slide {
  id: string;
  title: string;
  description: string | null;
  languages: PageLanguage[];
  /** Capítulo do botão de ler. */
  number: number;
  /** A pessoa já abriu este mangá. */
  started: boolean;
}

const NEXT_COVERS = 4;
const coverOf = ({ id }: Slide) => `/api/capas/${id}`;

/** Mangás mais populares, um por vez. Só troca quando a pessoa pede. */
export function Banner({ slides }: { slides: Slide[] }) {
  const t = useTranslations('Banner');
  const tSeries = useTranslations('Series');
  const [current, setCurrent] = useState(0);
  const total = slides.length;
  const at = Math.min(current, total - 1);
  const slide = slides[at];
  if (!slide) return null;
  const { id, title, description, languages, number, started } = slide;
  const following = Array.from({ length: Math.min(NEXT_COVERS, total - 1) }, (_, step) => (at + step + 1) % total);

  return (
    <section className={styles.banner} aria-label={t('label')}>
      <img className={styles.art} src={coverOf(slide)} alt="" />
      {/* O botão Ver capítulos e o título já dizem para onde a capa leva. */}
      <Link className={styles.cover} href={`/manga/${id}`} tabIndex={-1} aria-hidden="true">
        <img src={coverOf(slide)} alt="" />
      </Link>
      <div className={styles.text}>
        <p>{t('label')}</p>
        <h2>
          <Link href={`/manga/${id}`}>{title}</Link>
        </h2>
        {description && <p className={styles.description}>{description}</p>}
        <Languages languages={languages} />
        <div className={styles.actions}>
          <Button asChild variant="primary">
            <ChapterLink series={id} number={number}>
              {tSeries(started ? 'resume' : 'read', { number })}
            </ChapterLink>
          </Button>
          <Button asChild className={styles.more}>
            <Link href={`/manga/${id}`}>{t('chapters')}</Link>
          </Button>
        </div>
      </div>
      {total > 1 && (
        <>
          {/* As marcas de baixo já levam a cada mangá pelo teclado. */}
          <div className={styles.following} aria-hidden="true">
            {following.map((position) => {
              const next = slides[position] as Slide;
              return (
                <button key={next.id} type="button" tabIndex={-1} onClick={() => setCurrent(position)}>
                  <img src={coverOf(next)} alt="" />
                </button>
              );
            })}
          </div>
          <Button
            className={`${styles.arrow} ${styles.previous}`}
            aria-label={t('previous')}
            onClick={() => setCurrent((at - 1 + total) % total)}
          >
            <Icon name="back" />
          </Button>
          <Button
            className={`${styles.arrow} ${styles.next}`}
            aria-label={t('next')}
            onClick={() => setCurrent((at + 1) % total)}
          >
            <Icon name="forward" />
          </Button>
          <div className={styles.dots} role="group" aria-label={t('choose')}>
            {slides.map((item, position) => (
              <button
                key={item.id}
                type="button"
                aria-label={item.title}
                aria-current={position === at}
                onClick={() => setCurrent(position)}
              />
            ))}
          </div>
          <p className={styles.srOnly} role="status">
            {t('position', { position: at + 1, total, title })}
          </p>
        </>
      )}
    </section>
  );
}
