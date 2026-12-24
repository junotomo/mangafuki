import type { Metadata } from 'next';
import type { Locale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import styles from '@/auth/auth.module.css';
import { SignUpForm } from '@/auth/forms';
import { hasGoogle } from '@/auth/server';

// As variáveis do Google são lidas quando a página é aberta.
export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Auth');
  return { title: t('signUpTitle') };
}

export default async function SignUpPage({ params }: PageProps<'/[locale]/criar-conta'>) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const t = await getTranslations('Auth');
  return (
    <>
      <h1>{t('signUpTitle')}</h1>
      <p className={styles.muted}>{t('signUpText')}</p>
      <SignUpForm google={hasGoogle()} />
    </>
  );
}
