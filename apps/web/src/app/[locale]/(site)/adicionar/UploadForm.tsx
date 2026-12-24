'use client';

import { Button, FileUpload, SegmentedControl, TextArea, TextField } from 'mangafuki-ds';
import { useTranslations } from 'next-intl';
import { type FormEvent, useId, useRef, useState } from 'react';
import type { SeriesOption } from '@/catalog/queries';
import {
  ARCHIVE_MAX_BYTES,
  DESCRIPTION_MAX,
  numberFromFileName,
  type PageLanguage,
  readChapterNumber,
  TITLE_MAX,
} from '@/catalog/rules';
import { FileRow, type Row } from './FileRow';
import { type Problem, SendError, sendChapter, sendSeries } from './send';
import styles from './upload.module.css';

const NEW = 'new';
const problemOf = (error: unknown): Problem => (error instanceof SendError ? error.problem : 'failed');

function toRow(file: File): Row {
  const problem = !/\.(cbz|zip)$/i.test(file.name)
    ? 'corrupt'
    : file.size > ARCHIVE_MAX_BYTES
      ? 'tooLarge'
      : undefined;
  return {
    key: crypto.randomUUID(),
    file,
    number: String(numberFromFileName(file.name) ?? ''),
    title: '',
    replace: false,
    status: problem ? 'refused' : 'waiting',
    percent: 0,
    problem,
  };
}

/** Envio de vários capítulos, um arquivo para cada. */
export function UploadForm({ series, initial }: { series: SeriesOption[]; initial?: string | string[] }) {
  const t = useTranslations('Upload');
  const selectId = useId();
  const coverId = useId();
  const [options, setOptions] = useState(series);
  const [target, setTarget] = useState(
    () => (series.find(({ id }) => id === initial) ?? series[0])?.id ?? NEW,
  );
  const [language, setLanguage] = useState<PageLanguage>('ja');
  const [rows, setRows] = useState<Row[]>([]);
  const [rights, setRights] = useState(false);
  const batch = useRef('');
  const [busy, setBusy] = useState(false);
  const [seriesProblem, setSeriesProblem] = useState<Problem>();

  const known = options.find((option) => option.id === target)?.chapters ?? [];
  const exists = (number: number | null) =>
    known.some((chapter) => chapter.number === number && chapter.language === language);
  // Um arquivo recusado sai do envio, mas não impede os outros.
  const open = rows.filter((row) => row.status !== 'done' && row.status !== 'refused');
  const numbers = open.map((row) => readChapterNumber(row.number));

  function rowIssue(row: Row): 'number' | 'repeated' | 'exists' | undefined {
    if (!open.includes(row)) return undefined;
    const number = readChapterNumber(row.number);
    if (number === null) return 'number';
    if (numbers.filter((other) => other === number).length > 1) return 'repeated';
    return exists(number) ? 'exists' : undefined;
  }
  const ready =
    open.length > 0 &&
    open.every((row) => {
      const issue = rowIssue(row);
      return !issue || (issue === 'exists' && row.replace);
    });

  const change = (key: string, next: Partial<Row>) =>
    setRows((current) => current.map((row) => (row.key === key ? { ...row, ...next } : row)));

  /** A permissão de trocar páginas vale só para o mangá e o idioma em que foi dada. */
  const forgetReplace = () => setRows((current) => current.map((row) => ({ ...row, replace: false })));

  async function chooseSeries(form: HTMLFormElement) {
    if (target !== NEW) return target;
    const data = new FormData(form);
    data.set('rights', 'yes');
    const created = await sendSeries(data);
    setOptions((current) => [...current, { ...created, chapters: [] }]);
    setTarget(created.id);
    return created.id;
  }

  async function send(row: Row, seriesId: string) {
    const number = readChapterNumber(row.number);
    if (number === null) return;
    change(row.key, { status: 'sending', percent: 0, problem: undefined });
    const remember = () =>
      setOptions((current) =>
        current.map((option) =>
          option.id === seriesId
            ? { ...option, chapters: [...option.chapters, { number, language }] }
            : option,
        ),
      );
    try {
      const { file, title, replace } = row;
      await sendChapter({ file, series: seriesId, number, title, language, replace, batch: batch.current }, (percent) =>
        change(row.key, { percent }),
      );
      remember();
      change(row.key, { status: 'done' });
    } catch (error) {
      const problem = problemOf(error);
      // Outra pessoa pode ter enviado o mesmo capítulo depois que esta página abriu.
      if (problem === 'exists') remember();
      const retry = problem === 'failed' || problem === 'exists' || problem === 'forbidden';
      change(row.key, { status: retry ? 'failed' : 'refused', problem });
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready || !rights || busy) return;
    setBusy(true);
    // Tentar de novo o que falhou continua o mesmo envio.
    if (!batch.current || !open.some(({ status }) => status === 'failed')) batch.current = crypto.randomUUID();
    setSeriesProblem(undefined);
    try {
      const seriesId = await chooseSeries(event.currentTarget);
      for (const row of open) await send(row, seriesId);
    } catch (error) {
      setSeriesProblem(problemOf(error));
    }
    setBusy(false);
  }

  return (
    <form className={styles.form} onSubmit={submit}>
      <div className={styles.files}>
        <FileUpload
          label={t('files')}
          buttonLabel={t('choose')}
          dropLabel={t('drop')}
          accept=".cbz,.zip"
          multiple
          disabled={busy}
          onFilesSelect={(files) => setRows((current) => [...current, ...files.map(toRow)])}
        />
        {rows.length > 0 && (
          <section className={styles.files} aria-labelledby="capitulos">
            <div>
              <h2 id="capitulos">{t('count', { count: rows.length })}</h2>
              <p className={styles.muted}>{t('check')}</p>
            </div>
            <ul className={styles.rows}>
              {rows.map((row) => (
                <FileRow
                  key={row.key}
                  row={row}
                  issue={rowIssue(row)}
                  locked={busy}
                  onChange={(next) => change(row.key, next)}
                  onRemove={() => setRows((current) => current.filter(({ key }) => key !== row.key))}
                />
              ))}
            </ul>
          </section>
        )}
      </div>

      <fieldset className={styles.box} disabled={busy}>
        <legend className={styles.srOnly}>{t('details')}</legend>
        <div className="mf-Field-field">
          <label className="mf-Field-label" htmlFor={selectId}>
            {t('series')}
          </label>
          <select
            className="mf-Field-control"
            id={selectId}
            value={target}
            onChange={(event) => {
              setTarget(event.target.value);
              forgetReplace();
            }}
          >
            {options.map(({ id, title }) => (
              <option key={id} value={id}>
                {title}
              </option>
            ))}
            <option value={NEW}>{t('newSeries')}</option>
          </select>
        </div>
        {target === NEW && (
          <>
            <TextField label={t('seriesTitle')} name="title" required maxLength={TITLE_MAX} />
            <TextField label={t('originalTitle')} name="originalTitle" maxLength={TITLE_MAX} />
            <TextArea label={t('description')} name="description" rows={4} maxLength={DESCRIPTION_MAX} />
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
        )}
        <div className={styles.language}>
          <span className="mf-Field-label" aria-hidden="true">
            {t('language')}
          </span>
          <SegmentedControl
            label={t('language')}
            value={language}
            onValueChange={(value) => {
              setLanguage(value);
              forgetReplace();
            }}
            options={[
              { value: 'ja', label: 'Japanese', lang: 'en' },
              { value: 'en', label: 'English', lang: 'en' },
            ]}
          />
          <p className={styles.muted}>{t(language === 'ja' ? 'raw' : 'translated')}</p>
        </div>
        <label className={styles.check}>
          <input type="checkbox" checked={rights} onChange={(event) => setRights(event.target.checked)} />
          {t('rights')}
        </label>
        {seriesProblem && (
          <p className={styles.failure} role="alert">
            {t(seriesProblem === 'badImage' ? 'badCover' : `problem.${seriesProblem}`)}
          </p>
        )}
        <Button type="submit" variant="primary" disabled={!ready || !rights || busy}>
          {busy ? t('sending') : t('submit', { count: open.length })}
        </Button>
        <p className={styles.muted}>{t('everyone')}</p>
      </fieldset>
    </form>
  );
}
