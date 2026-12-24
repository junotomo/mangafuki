'use client';

import { TextArea, TextField } from 'mangafuki-ds';
import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import type { Reference } from '@/catalog/references';
import { DESCRIPTION_MAX, type Genre, genres, TITLE_MAX } from '@/catalog/rules';
import { ReferenceSearch } from './ReferenceSearch';
import styles from './upload.module.css';

const empty = { title: '', originalTitle: '', authors: '', genres: [] as Genre[] };

/** Dados de um mangá novo, escritos à mão ou preenchidos pela busca. */
export function SeriesFields() {
  const t = useTranslations('Upload');
  const genreName = useTranslations('Genres');
  const coverId = useId();
  const [data, setData] = useState(empty);
  const change = (next: Partial<typeof empty>) => setData((current) => ({ ...current, ...next }));

  function fill({ title, originalTitle, authors, genres }: Reference) {
    setData({ title, originalTitle, authors, genres });
  }

  return (
    <>
      <ReferenceSearch onUse={fill} />
      <TextField
        label={t('seriesTitle')}
        name="title"
        required
        maxLength={TITLE_MAX}
        value={data.title}
        onChange={(event) => change({ title: event.target.value })}
      />
      <TextField
        label={t('originalTitle')}
        name="originalTitle"
        maxLength={TITLE_MAX}
        value={data.originalTitle}
        onChange={(event) => change({ originalTitle: event.target.value })}
      />
      <TextField
        label={t('authors')}
        name="authors"
        maxLength={TITLE_MAX}
        value={data.authors}
        onChange={(event) => change({ authors: event.target.value })}
      />
      <TextArea label={t('description')} name="description" rows={4} maxLength={DESCRIPTION_MAX} />
      <fieldset className={styles.genres}>
        <legend className="mf-Field-label">{t('genres')}</legend>
        {genres.map((genre) => (
          <label key={genre} className={styles.check}>
            <input
              type="checkbox"
              name="genres"
              value={genre}
              checked={data.genres.includes(genre)}
              onChange={(event) =>
                change({
                  genres: event.target.checked
                    ? [...data.genres, genre]
                    : data.genres.filter((other) => other !== genre),
                })
              }
            />
            {genreName(genre)}
          </label>
        ))}
      </fieldset>
      <div className="mf-Field-field">
        <label className="mf-Field-label" htmlFor={coverId}>
          {t('cover')}
        </label>
        <input
          className={styles.cover}
          id={coverId}
          type="file"
          name="cover"
          accept=".jpg,.jpeg,.png,.webp"
          required
        />
      </div>
    </>
  );
}
