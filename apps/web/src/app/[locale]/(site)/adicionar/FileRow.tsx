'use client';

import { Button, ProgressBar, StatusBadge, TextField } from 'mangafuki-ds';
import { useTranslations } from 'next-intl';
import { TITLE_MAX } from '@/catalog/rules';
import { Icon } from '@/components/Icon';
import type { Problem } from './send';
import styles from './upload.module.css';

export interface Row {
  key: string;
  file: File;
  number: string;
  title: string;
  /** Trocar as páginas de um capítulo que já existe. */
  replace: boolean;
  /** `failed` aceita nova tentativa. `refused` precisa de outro arquivo. */
  status: 'waiting' | 'sending' | 'done' | 'failed' | 'refused';
  percent: number;
  problem?: Problem;
}

interface Props {
  row: Row;
  issue?: 'number' | 'repeated' | 'exists';
  locked: boolean;
  onChange: (next: Partial<Row>) => void;
  onRemove: () => void;
}

export function FileRow({ row, issue, locked, onChange, onRemove }: Props) {
  const t = useTranslations('Upload');
  const { file, status, problem, percent } = row;
  const fixed = locked || status === 'done' || status === 'refused';
  return (
    <li className={styles.row} aria-label={file.name}>
      <TextField
        label={t('number')}
        inputMode="decimal"
        value={row.number}
        disabled={fixed}
        error={issue === 'number' || issue === 'repeated' ? t(issue === 'number' ? 'badNumber' : 'repeated') : undefined}
        // A permissão de trocar páginas vale só para o número em que foi dada.
        onChange={(event) => onChange({ number: event.target.value, replace: false })}
      />
      <TextField
        label={t('chapterTitle')}
        hint={file.name}
        value={row.title}
        maxLength={TITLE_MAX}
        disabled={fixed}
        onChange={(event) => onChange({ title: event.target.value })}
      />
      <Button
        className={styles.remove}
        aria-label={t('remove', { file: file.name })}
        disabled={locked}
        onClick={onRemove}
      >
        <Icon name="close" />
      </Button>
      <div className={styles.outcome} role="status">
        {issue === 'exists' && (
          <label className={styles.check}>
            <input
              type="checkbox"
              checked={row.replace}
              disabled={locked}
              onChange={(event) => onChange({ replace: event.target.checked })}
            />
            {t('replace')}
          </label>
        )}
        {status === 'done' && <StatusBadge status="success">{t('done')}</StatusBadge>}
        {problem && problem !== 'exists' && <p className={styles.failure}>{t(`problem.${problem}`)}</p>}
      </div>
      {status === 'sending' && (
        <ProgressBar
          className={styles.outcome}
          label={t(percent < 100 ? 'sendingFile' : 'checking')}
          value={percent}
          valueLabel={`${percent}%`}
        />
      )}
    </li>
  );
}
