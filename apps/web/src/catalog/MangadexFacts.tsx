import { useTranslations } from 'next-intl';
import { Icon } from '@/components/Icon';
import styles from './catalog.module.css';

interface MangadexFactsProps {
  rating: number | null;
  chapter: number | null;
}

/** Nota e último capítulo no MangaDex. O que ele não informa não aparece. */
export function MangadexFacts({ rating, chapter }: MangadexFactsProps) {
  const t = useTranslations('Mangadex');
  return (
    <>
      {rating !== null && (
        <span className={styles.rating} title={t('ratingSource')}>
          <Icon name="star" />
          <span className={styles.srOnly}>{t('ratingSource')}</span>
          {t('rating', { rating })}
        </span>
      )}
      {chapter !== null && <span className={styles.muted}>{t('chapter', { number: chapter })}</span>}
    </>
  );
}
