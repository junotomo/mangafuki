'use client';

import { Button } from 'mangafuki-ds';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import type { PageImage } from '@/catalog/queries';
import styles from './reader.module.css';

interface Props {
  page: PageImage;
  alt: string;
  lazy?: boolean;
  onLoad?: () => void;
}

/** Uma página do capítulo. Se a imagem falhar, oferece nova tentativa sem travar a leitura. */
export function PageSheet({ page, alt, lazy = false, onLoad }: Props) {
  const t = useTranslations('Reader');
  const [attempt, setAttempt] = useState(0);
  const [broken, setBroken] = useState(false);
  const image = useRef<HTMLImageElement>(null);

  useEffect(() => {
    // A imagem pode terminar antes de o React ligar os eventos.
    const { complete, naturalWidth } = image.current ?? {};
    if (!complete) return;
    if (naturalWidth) onLoad?.();
    else setBroken(true);
    // Só na montagem: depois disso, os eventos da imagem avisam.
  }, []);

  if (broken) {
    return (
      <div className={styles.notice} role="alert">
        <p>{t('broken')}</p>
        <Button
          onClick={() => {
            setBroken(false);
            setAttempt(attempt + 1);
          }}
        >
          {t('retry')}
        </Button>
      </div>
    );
  }
  return (
    <img
      ref={image}
      className={styles.sheet}
      src={`/api/paginas/${page.id}${attempt ? `?tentativa=${attempt}` : ''}`}
      alt={alt}
      width={page.width}
      height={page.height}
      loading={lazy ? 'lazy' : 'eager'}
      onLoad={onLoad}
      onError={() => setBroken(true)}
    />
  );
}
