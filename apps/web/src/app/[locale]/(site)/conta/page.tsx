import type { Metadata } from 'next';
import type { Locale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { AccountDoor } from '@/auth/AccountActions';
import { Appearance } from './Appearance';
import { AccountSections } from './AccountSections';
import styles from './conta.module.css';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Account');
  return { title: t('title') };
}

export default async function AccountPage({ params }: PageProps<'/[locale]/conta'>) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const t = await getTranslations('Account');
  return (
    <>
      <div className={styles.bar}>
        <h1>{t('title')}</h1>
        <AccountDoor />
      </div>
      <Appearance />
      <AccountSections />
    </>
  );
}
