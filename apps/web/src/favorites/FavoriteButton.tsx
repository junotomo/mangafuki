'use client';

import { Button } from 'mangafuki-ds';
import { useTranslations } from 'next-intl';
import { startTransition, useOptimistic, useState, useTransition } from 'react';
import { EntryLink } from '@/auth/AccountActions';
import catalog from '@/catalog/catalog.module.css';
import { Icon } from '@/components/Icon';
import { useRouter } from '@/i18n/navigation';
import { usePreferences } from '@/preferences/client';
import styles from './favorites.module.css';

interface Props {
  series: string;
  favorite: boolean;
  signedIn: boolean;
}

/** Guarda o mangá nos favoritos. Para um visitante, oferece Entrar. */
export function FavoriteButton({ series, favorite, signedIn }: Props) {
  const t = useTranslations('Favorites');
  const auth = useTranslations('Auth');
  const router = useRouter();
  const { preferences } = usePreferences();
  const [pending, start] = useTransition();
  const [shown, setShown] = useOptimistic(favorite);
  const [problem, setProblem] = useState<'signIn' | 'failed' | null>(null);

  function toggle() {
    if (pending) return;
    if (!signedIn) {
      setProblem('signIn');
      return;
    }
    start(async () => {
      setShown(!shown);
      const response = await fetch(`/api/favoritos/${series}`, { method: shown ? 'DELETE' : 'PUT' }).catch(
        () => null,
      );
      startTransition(() => {
        setProblem(response?.ok ? null : response?.status === 401 ? 'signIn' : 'failed');
        // A biblioteca e o botão de voltar também mostram os favoritos.
        if (response?.ok) router.refresh();
      });
    });
  }

  const hint = problem ?? (!shown ? 'before' : preferences?.notify === false ? 'silent' : 'after');
  return (
    <>
      <Button className={styles.button} aria-pressed={shown} aria-disabled={pending} onClick={toggle}>
        <Icon name="star" />
        {t(shown ? 'remove' : 'add')}
      </Button>
      <div className={styles.hint}>
        <p className={catalog.muted} role="status">
          {t(hint)}
        </p>
        {problem === 'signIn' && (
          <EntryLink to="/entrar" variant="primary">
            {auth('signIn')}
          </EntryLink>
        )}
      </div>
    </>
  );
}
