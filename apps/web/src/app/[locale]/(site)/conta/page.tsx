import { Button } from 'mangafuki-ds';
import type { Metadata } from 'next';
import type { Locale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { headers } from 'next/headers';
import { AccountDoor } from '@/auth/AccountActions';
import { canManage, getViewer } from '@/catalog/access';
import { countReported } from '@/comments/reports';
import { Link } from '@/i18n/navigation';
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
  const reports = await getTranslations('Reports');
  const viewer = await getViewer(await headers());
  const reported = await countReported(viewer);
  return (
    <>
      <div className={styles.bar}>
        <h1>{t('title')}</h1>
        <AccountDoor />
      </div>
      {canManage(viewer) && (
        <section className={styles.box} aria-labelledby="denuncias">
          <h2 id="denuncias">{reports('title')}</h2>
          <p className={styles.hint}>{reports('waiting', { count: reported })}</p>
          <Button asChild>
            <Link href="/denuncias">{reports('open')}</Link>
          </Button>
        </section>
      )}
      <Appearance />
      <AccountSections />
    </>
  );
}
