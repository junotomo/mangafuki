'use client';

import { Button } from 'mangafuki-ds';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { RemoveButton } from '@/catalog/RemoveButton';
import { useRouter } from '@/i18n/navigation';
import styles from './reports.module.css';

/** Mantém ou exclui um comentário denunciado. */
export function ReportActions({ id, author }: { id: string; author: string }) {
  const t = useTranslations('Reports');
  const remove = useTranslations('Remove');
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<'forbidden' | 'failed' | null>(null);

  function resolved() {
    // O comentário sai da lista, então o foco vai para o título.
    document.getElementById('denuncias')?.focus();
    router.refresh();
  }

  async function keep() {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    const response = await fetch(`/api/comentarios/${id}/denuncia`, { method: 'DELETE' }).catch(() => null);
    setBusy(false);
    if (response?.ok) resolved();
    else setProblem(response?.status === 401 || response?.status === 403 ? 'forbidden' : 'failed');
  }

  return (
    <>
      <div className={styles.actions}>
        <Button size="sm" aria-disabled={busy} onClick={keep}>
          {t('keep')}
        </Button>
        <RemoveButton
          label={t('remove')}
          question={t('removeQuestion', { author })}
          explanation={t('removeExplanation')}
          path={`/api/comentarios/${id}`}
          onRemoved={resolved}
        />
      </div>
      {problem && <p role="alert">{problem === 'forbidden' ? t('forbidden') : remove('failed')}</p>}
    </>
  );
}
