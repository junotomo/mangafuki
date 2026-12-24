import type { Metadata } from 'next';
import type { Locale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Suspense } from 'react';
import styles from '@/auth/auth.module.css';
import { RequestResetForm } from '@/auth/forms';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Auth');
  return { title: t('resetTitle') };
}

export default async function RequestResetPage({ params }: PageProps<'/[locale]/recuperar-senha'>) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const t = await getTranslations('Auth');
  return (
    <>
      <h1>{t('resetTitle')}</h1>
      <p className={styles.muted}>{t('resetText')}</p>
      <Suspense>
        <RequestResetForm />
      </Suspense>
    </>
  );
}
