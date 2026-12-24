'use client';

import { Button } from 'mangafuki-ds';
import { useTranslations } from 'next-intl';
import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from '@/components/Icon';
import styles from './auth.module.css';
import { SignInFields, SignUpFields } from './forms';

interface Props {
  /** Por que a conta é necessária. */
  reason: string;
  google: boolean;
  /** A pessoa desistiu. */
  onClose: () => void;
  /** A pessoa entrou ou criou a conta, sem sair da página. */
  onDone: () => void;
}

/** Entrar ou criar conta no centro da tela, por cima da página. Abre quando aparece. */
export function AuthDialog({ reason, google, onClose, onDone }: Props) {
  const t = useTranslations('Auth');
  const titleId = useId();
  const reasonId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const done = useRef(false);
  const [creating, setCreating] = useState(false);
  const search = useSearchParams().toString();
  // O Google sai do site e volta para este endereço, que já tem o idioma.
  const here = usePathname() + (search && `?${search}`);

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
    title.current?.focus();
  }, [creating]);

  function finish() {
    done.current = true;
    dialog.current?.close();
  }

  // Fora do painel de comentários, que pode estar escondido quando a janela abre.
  return createPortal(
    <dialog
      ref={dialog}
      className={styles.dialog}
      aria-labelledby={titleId}
      aria-describedby={reasonId}
      onClose={() => (done.current ? onDone() : onClose())}
    >
      <div className={styles.head}>
        <h2 id={titleId} ref={title} tabIndex={-1}>
          {t(creating ? 'signUpTitle' : 'signInTitle')}
        </h2>
        <Button className={styles.close} aria-label={t('close')} onClick={() => dialog.current?.close()}>
          <Icon name="close" />
        </Button>
      </div>
      <p id={reasonId}>{reason}</p>
      {creating ? (
        <SignUpFields google={google} callbackURL={here} onDone={finish} />
      ) : (
        <SignInFields google={google} callbackURL={here} onDone={finish} />
      )}
      <p className={styles.other}>{t(creating ? 'hasAccount' : 'noAccount')}</p>
      <Button onClick={() => setCreating(!creating)}>{t(creating ? 'signIn' : 'register')}</Button>
    </dialog>,
    document.body,
  );
}
