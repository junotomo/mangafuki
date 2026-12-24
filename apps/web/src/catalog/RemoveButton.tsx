'use client';

import { Button } from 'mangafuki-ds';
import { useTranslations } from 'next-intl';
import { useId, useRef, useState } from 'react';
import { Icon } from '@/components/Icon';
import styles from './remove.module.css';

interface Props {
  /** Nome do botão que abre a confirmação. */
  label: string;
  /** Mostra só o ícone. */
  compact?: boolean;
  question: string;
  explanation: string;
  /** Endereço da API que exclui. */
  path: string;
  onRemoved: () => void;
}

/** Botão do administrador que exclui depois de uma confirmação. */
export function RemoveButton({ label, compact, question, explanation, path, onRemoved }: Props) {
  const t = useTranslations('Remove');
  const titleId = useId();
  const textId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<'forbidden' | 'failed' | null>(null);

  async function remove() {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    const response = await fetch(path, { method: 'DELETE' }).catch(() => null);
    setBusy(false);
    // Se outra pessoa já excluiu, o resultado é o mesmo.
    if (response?.ok || response?.status === 404) {
      dialog.current?.close();
      onRemoved();
    } else {
      setProblem(response?.status === 401 || response?.status === 403 ? 'forbidden' : 'failed');
    }
  }

  return (
    <>
      <Button
        size="sm"
        className={compact ? styles.compact : undefined}
        aria-label={compact ? label : undefined}
        onClick={() => {
          setProblem(null);
          dialog.current?.showModal();
        }}
      >
        <Icon name="trash" />
        {!compact && label}
      </Button>
      <dialog ref={dialog} className={styles.dialog} aria-labelledby={titleId} aria-describedby={textId}>
        <h2 id={titleId}>{question}</h2>
        <p id={textId}>{explanation}</p>
        {problem && (
          <p className={styles.problem} role="alert">
            {t(problem)}
          </p>
        )}
        <div className={styles.actions}>
          {/* O foco começa na opção que não apaga nada. */}
          <Button onClick={() => dialog.current?.close()}>{t('cancel')}</Button>
          <Button className={styles.danger} aria-disabled={busy} onClick={remove}>
            {t('confirm')}
          </Button>
        </div>
      </dialog>
    </>
  );
}
