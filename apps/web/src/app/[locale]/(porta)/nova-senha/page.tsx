import type { Metadata } from 'next';
import type { Locale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Suspense } from 'react';
import styles from '@/auth/auth.module.css';
import { NewPasswordForm } from '@/auth/forms';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Auth');
  return { title: t('newPasswordTitle') };
}

export default async function NewPasswordPage({ params }: PageProps<'/[locale]/nova-senha'>) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const t = await getTranslations('Auth');
  return (
    <>
      <h1>{t('newPasswordTitle')}</h1>
      <p className={styles.muted}>{t('newPasswordText')}</p>
      <Suspense>
        <NewPasswordForm />
      </Suspense>
    </>
  );
}
