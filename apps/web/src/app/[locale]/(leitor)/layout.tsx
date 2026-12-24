import type { Locale } from 'next-intl';
import { setRequestLocale } from 'next-intl/server';
import { AccountLocale } from '@/preferences/client';
import { HoldTheme } from '@/theme/ThemeProvider';

/** O leitor ocupa a tela toda. Este layout continua montado de um capítulo para outro. */
export default async function ReaderLayout({ children, params }: LayoutProps<'/[locale]'>) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  return (
    <>
      <AccountLocale />
      <HoldTheme />
      {children}
    </>
  );
}
