'use client';

import { Button } from 'mangafuki-ds';
import { useTranslations } from 'next-intl';
import { startTransition, useOptimistic, useState, useTransition } from 'react';
import { AuthDialog } from '@/auth/AuthDialog';
import catalog from '@/catalog/catalog.module.css';
import { Icon } from '@/components/Icon';
import { useRouter } from '@/i18n/navigation';
import { usePreferences } from '@/preferences/client';
import styles from './favorites.module.css';

interface Props {
  series: string;
  favorite: boolean;
  signedIn: boolean;
  /** Mostra o Google na janela de entrar. */
  google: boolean;
}

/** Guarda o mangá nos favoritos. Um visitante só precisa da conta na hora de favoritar. */
export function FavoriteButton({ series, favorite, signedIn, google }: Props) {
  const t = useTranslations('Favorites');
  const router = useRouter();
  const { preferences } = usePreferences();
  const [pending, start] = useTransition();
  const [shown, setShown] = useOptimistic(favorite);
  const [problem, setProblem] = useState<'signIn' | 'failed' | null>(null);
  const [asking, setAsking] = useState(false);

  function save(wanted: boolean, entered = false) {
    start(async () => {
      setShown(wanted);
      const response = await fetch(`/api/favoritos/${series}`, { method: wanted ? 'PUT' : 'DELETE' }).catch(
        () => null,
      );
      const refused = response?.status === 401;
      startTransition(() => {
        // Uma sessão encerrada em outra aba também pede a conta.
        if (refused && !entered) setAsking(true);
        else setProblem(response?.ok ? null : refused ? 'signIn' : 'failed');
        // A biblioteca e o botão de voltar também mostram os favoritos. Quem acabou de entrar muda a página toda.
        if (response?.ok || entered) router.refresh();
      });
    });
  }

  function toggle() {
    if (pending) return;
    setProblem(null);
    if (signedIn) save(!shown);
    else setAsking(true);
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
      </div>
      {asking && (
        <AuthDialog
          reason={t('signIn')}
          google={google}
          onClose={() => setAsking(false)}
          onDone={() => {
            setAsking(false);
            save(true, true);
          }}
        />
      )}
    </>
  );
}
