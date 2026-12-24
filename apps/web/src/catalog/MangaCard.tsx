import { SeriesCard } from 'mangafuki-ds';
import type { ReactNode } from 'react';
import { Link } from '@/i18n/navigation';
import styles from './catalog.module.css';

interface MangaCardProps {
  id: string;
  title: string;
  headingLevel: 2 | 3;
  children?: ReactNode;
}

/** Cartão de um mangá nas grades. Um título longo fica em duas linhas e aparece inteiro ao passar o mouse. */
export function MangaCard({ id, title, headingLevel, children }: MangaCardProps) {
  return (
    <SeriesCard
      className={styles.card}
      title={
        <Link href={`/manga/${id}`} title={title}>
          {title}
        </Link>
      }
      headingLevel={headingLevel}
      coverSrc={`/api/capas/${id}`}
    >
      {children}
    </SeriesCard>
  );
}
