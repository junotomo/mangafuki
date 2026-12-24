'use client';

import { Button, SegmentedControl } from 'mangafuki-ds';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import styles from '@/catalog/catalog.module.css';
import { RemoveButton } from '@/catalog/RemoveButton';
import { chapterState, type PageLanguage } from '@/catalog/rules';
import { Icon } from '@/components/Icon';
import { useRouter } from '@/i18n/navigation';
import { ChapterLink } from '@/reading/ChapterLink';

interface Chapter {
  number: number;
  title: string | null;
  languages: PageLanguage[];
  info: string;
}

interface Props {
  seriesId: string;
  chapters: Chapter[];
  canManage: boolean;
}

/** Capítulos com Raw ou Translated. Chegam do mais novo para o mais antigo. */
export function ChapterList({ seriesId, chapters, canManage }: Props) {
  const t = useTranslations('Series');
  const tRemove = useTranslations('Remove');
  const router = useRouter();
  const [filter, setFilter] = useState<'all' | 'translated' | 'raw'>('all');
  const [newest, setNewest] = useState(true);
  const inState = (state: 'translated' | 'raw') =>
    chapters.filter(({ languages }) => chapterState(languages) === state);
  const translated = inState('translated');
  const raw = inState('raw');
  const shown = { all: chapters, translated, raw }[filter];
  return (
    <>
      <div className={styles.bar}>
        <SegmentedControl
          label={t('show')}
          value={filter}
          onValueChange={setFilter}
          options={[
            { value: 'all', label: t('all') },
            { value: 'translated', label: `Translated (${translated.length})`, lang: 'en' },
            { value: 'raw', label: `Raw (${raw.length})`, lang: 'en' },
          ]}
        />
        <Button size="sm" onClick={() => setNewest(!newest)}>
          <Icon name="order" />
          {t(newest ? 'newest' : 'oldest')}
        </Button>
      </div>
      {shown.length === 0 && <p role="status">{t('none')}</p>}
      <ul className={styles.rows}>
        {(newest ? shown : shown.toReversed()).map(({ number, title, languages, info }) => {
          const isTranslated = chapterState(languages) === 'translated';
          return (
            <li key={number}>
              <ChapterLink className={styles.row} series={seriesId} number={number}>
                <span>
                  <strong>{title ? t('chapterWithTitle', { number, title }) : t('chapter', { number })}</strong>
                  <span className={styles.muted}>{info}</span>
                </span>
                <span className={`${styles.tag} ${isTranslated ? styles.english : ''}`} lang="en">
                  {isTranslated ? 'Translated' : 'Raw'}
                </span>
              </ChapterLink>
              {canManage && (
                <RemoveButton
                  compact
                  label={tRemove('chapter', { number })}
                  question={tRemove('chapterQuestion', { number })}
                  explanation={tRemove('chapterExplanation')}
                  path={`/api/mangas/${seriesId}/capitulos/${number}`}
                  onRemoved={() => {
                    // A linha some, então o foco vai para o título da lista.
                    document.getElementById('capitulos')?.focus();
                    router.refresh();
                  }}
                />
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}
