'use client';

import { Button, TextField } from 'mangafuki-ds';
import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import type { Reference } from '@/catalog/references';
import { TITLE_MAX } from '@/catalog/rules';
import styles from './upload.module.css';

type Result = Reference[] | 'unavailable' | 'forbidden';

async function search(text: string): Promise<Result> {
  const response = await fetch(`/api/referencias?${new URLSearchParams({ q: text })}`).catch(() => null);
  if (response?.status === 401 || response?.status === 403) return 'forbidden';
  const found: Reference[] | null = response?.ok ? await response.json().catch(() => null) : null;
  return found ?? 'unavailable';
}

/** Busca um mangá no MangaDex. O formulário continua funcionando sem ela. */
export function ReferenceSearch({
  onChoose,
  onDiscard,
}: {
  onChoose: (reference: Reference) => void;
  onDiscard: () => void;
}) {
  const t = useTranslations('Upload');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result>();
  const [used, setUsed] = useState<Reference>();
  const [discarded, setDiscarded] = useState(false);
  const status = useRef<HTMLParagraphElement>(null);

  async function run() {
    if (busy || !text.trim()) return;
    setBusy(true);
    setResult(await search(text.trim()));
    setBusy(false);
  }

  function choose(reference: Reference) {
    onChoose(reference);
    setUsed(reference);
    setDiscarded(false);
    setResult(undefined);
    // O botão usado some com a lista.
    status.current?.focus();
  }

  function discard() {
    onDiscard();
    setUsed(undefined);
    setResult(undefined);
    setDiscarded(true);
    status.current?.focus();
  }

  function message() {
    if (busy) return t('searching');
    if (result === 'forbidden') return t('problem.forbidden');
    if (result === 'unavailable') return t('unavailable');
    if (result) return t('found', { count: result.length });
    if (discarded) return t('discarded');
    return used && t('filled', { title: used.title });
  }

  return (
    <div className={styles.search}>
      <TextField
        label={t('search')}
        hint={t('searchHint')}
        maxLength={TITLE_MAX}
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          // Enter busca, em vez de enviar o formulário. Durante a escrita em japonês, ele só confirma o texto.
          if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
          event.preventDefault();
          run();
        }}
      />
      <Button size="sm" aria-disabled={busy} onClick={run}>
        {t('searchButton')}
      </Button>
      <p className={styles.muted} role="status" tabIndex={-1} ref={status}>
        {message()}
      </p>
      {used && (
        <Button size="sm" onClick={discard}>
          {t('discard')}
        </Button>
      )}
      {Array.isArray(result) && result.length > 0 && !busy && (
        <ul className={styles.results}>
          {result.map((reference) => (
            <li key={reference.id}>
              <button type="button" onClick={() => choose(reference)}>
                <strong>{reference.title}</strong>
                {reference.originalTitle && <span lang="ja">{reference.originalTitle}</span>}
                <span>{[reference.authors, reference.year].filter(Boolean).join(', ')}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
