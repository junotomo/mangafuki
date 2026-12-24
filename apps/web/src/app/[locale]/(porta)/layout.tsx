import type { Locale } from 'next-intl';
import { setRequestLocale } from 'next-intl/server';
import styles from '@/auth/auth.module.css';
import { Brand } from '@/components/Header';
import { HeaderTools } from '@/components/HeaderTools';

/** Telas de entrar e criar conta, com a ilustração ao lado. */
export default async function DoorLayout({ children, params }: LayoutProps<'/[locale]'>) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  return (
    <div className={styles.door}>
      <div className={styles.art}>
        <img src="/entrada.webp" alt="" />
      </div>
      <div className={styles.side}>
        <header className={styles.bar}>
          <Brand />
          <HeaderTools />
        </header>
        <main id="conteudo" tabIndex={-1} className={styles.gate}>
          {children}
        </main>
      </div>
    </div>
  );
}
