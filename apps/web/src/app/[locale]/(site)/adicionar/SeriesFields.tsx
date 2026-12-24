'use client';

import { TextArea, TextField } from 'mangafuki-ds';
import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import type { Reference } from '@/catalog/references';
import { DESCRIPTION_MAX, type Genre, genres, TITLE_MAX } from '@/catalog/rules';
import { ReferenceSearch } from './ReferenceSearch';
import styles from './upload.module.css';

const empty = { title: '', originalTitle: '', authors: '', description: '', genres: [] as Genre[] };

/** Dados de um mangá novo, escritos à mão ou preenchidos pela busca. */
export function SeriesFields() {
  const t = useTranslations('Upload');
  const genreName = useTranslations('Genres');
  const coverId = useId();
  const [data, setData] = useState(empty);
  const [reference, setReference] = useState<Reference>();
  const [ownCover, setOwnCover] = useState(false);
  const change = (next: Partial<typeof empty>) => setData((current) => ({ ...current, ...next }));

  function fill(found: Reference) {
    const { title, originalTitle, authors, description, genres } = found;
    setData({ title, originalTitle, authors, description, genres });
    setReference(found);
    setOwnCover(false);
  }

  /** Tira o que veio da busca e mantém o que o administrador mudou. */
  function discard() {
    if (!reference) return;
    const keep = <Key extends keyof typeof empty>(key: Key) =>
      data[key] === reference[key] ? empty[key] : data[key];
    setData({
      title: keep('title'),
      originalTitle: keep('originalTitle'),
      authors: keep('authors'),
      description: keep('description'),
      genres: keep('genres'),
    });
    setReference(undefined);
  }

  const foundCover = reference?.coverFile;

  return (
    <>
      <ReferenceSearch onChoose={fill} onDiscard={discard} />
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
      <TextArea
        label={t('description')}
        name="description"
        rows={4}
        maxLength={DESCRIPTION_MAX}
        value={data.description}
        onChange={(event) => change({ description: event.target.value })}
      />
      <details className={styles.genres}>
        <summary>{t('genres', { count: data.genres.length })}</summary>
        <div role="group" aria-label={t('genres', { count: data.genres.length })}>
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
        </div>
      </details>
      {reference && <input type="hidden" name="mangadexId" value={reference.id} />}
      {reference && foundCover && !ownCover && (
        <div className={styles.found}>
          <input type="hidden" name="mangadexCover" value={foundCover} />
          <img key={reference.id} src={`/api/referencias/${reference.id}/${foundCover}`} alt="" />
          <p className={styles.muted}>{t('foundCover')}</p>
        </div>
      )}
      <div className="mf-Field-field">
        <label className="mf-Field-label" htmlFor={coverId}>
          {t(foundCover ? 'otherCover' : 'cover')}
        </label>
        <input
          // Outra obra começa sem o arquivo escolhido para a anterior.
          key={reference?.id}
          className={styles.cover}
          id={coverId}
          type="file"
          name="cover"
          accept=".jpg,.jpeg,.png,.webp"
          required={!foundCover}
          onChange={(event) => setOwnCover(Boolean(event.target.files?.length))}
        />
      </div>
    </>
  );
}
