'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { AuthForm } from '@/auth/AuthForm';
import { authClient } from '@/auth/client';
import { changePreferences, usePreferences } from '@/preferences/client';
import styles from './conta.module.css';

function Notifications() {
  const t = useTranslations('Account');
  const { preferences } = usePreferences();
  return (
    <section className={styles.box} aria-labelledby="avisos">
      <h2 id="avisos">{t('notifications')}</h2>
      <label className={styles.check}>
        <input
          type="checkbox"
          disabled={!preferences}
          checked={preferences?.notify ?? true}
          onChange={(event) => changePreferences({ notify: event.target.checked })}
        />
        {t('notify')}
      </label>
    </section>
  );
}

function Profile({ name }: { name: string }) {
  const t = useTranslations('Account');
  const [saved, setSaved] = useState(false);
  return (
    <section className={styles.box} aria-labelledby="perfil">
      <h2 id="perfil">{t('profile')}</h2>
      <AuthForm
        names={['name']}
        initial={{ name }}
        submitLabel={t('saveName')}
        onSubmit={async (values) => {
          setSaved(false);
          const { error } = await authClient.updateUser(values);
          setSaved(!error);
          return error;
        }}
      />
      <p className={styles.hint} role="status">
        {saved && t('nameSaved')}
      </p>
    </section>
  );
}

/** Partes da tela Conta que só existem para quem entrou. */
export function AccountSections() {
  const { data } = authClient.useSession();
  if (!data) return null;
  return (
    <>
      <Notifications />
      <Profile key={data.user.id} name={data.user.name} />
    </>
  );
}
