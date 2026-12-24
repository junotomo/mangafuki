'use client';

import { Button } from 'mangafuki-ds';
import { useLocale, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { usePathname, useRouter } from '@/i18n/navigation';
import { changePreferences } from '@/preferences/client';
import { themeActions, useTheme } from '@/theme/ThemeProvider';
import styles from './Header.module.css';
import { Icon } from './Icon';

const languages = [
  { locale: 'pt-BR', short: 'PT' },
  { locale: 'en', short: 'EN' },
  { locale: 'es', short: 'ES' },
] as const;

/** Escolha do idioma do site e botão de tema. O topo acrescenta a conta em `children`. */
export function HeaderTools({ children }: { children?: ReactNode }) {
  const t = useTranslations('Nav');
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const { theme } = useTheme();
  return (
    <div className={styles.tools}>
      <select
        className={styles.select}
        aria-label={t('locale')}
        value={locale}
        onChange={(event) => {
          const next = languages.find((item) => item.locale === event.target.value);
          if (!next) return;
          changePreferences({ locale: next.locale });
          router.replace(pathname + window.location.search, { locale: next.locale });
        }}
      >
        {languages.map((item) => (
          <option key={item.locale} value={item.locale} lang={item.locale}>
            {item.short}
          </option>
        ))}
      </select>
      <Button
        className={styles.square}
        aria-label={t('theme')}
        onClick={() => themeActions.setTheme(theme === 'dark' ? 'light' : 'dark')}
      >
        <Icon name="theme" />
      </Button>
      {children}
    </div>
  );
}
