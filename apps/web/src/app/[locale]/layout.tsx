import 'mangafuki-ds/fonts.css';
import 'mangafuki-ds/styles.css';
import '../globals.css';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { hasLocale, NextIntlClientProvider } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Header } from '@/components/Header';
import { NavLinks } from '@/components/NavLinks';
import { routing } from '@/i18n/routing';
import { themeScript } from '@/theme/theme';
import { ThemeProvider } from '@/theme/ThemeProvider';

export const generateStaticParams = () => routing.locales.map((locale) => ({ locale }));

export async function generateMetadata({ params }: LayoutProps<'/[locale]'>): Promise<Metadata> {
  const { locale } = await params;
  // Um arquivo que não existe, como `/robots.txt`, também chega aqui no lugar do idioma.
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations({ locale, namespace: 'Site' });
  return {
    title: { default: 'MangaFuki', template: '%s | MangaFuki' },
    description: t('description'),
  };
}

export default async function LocaleLayout({ children, params }: LayoutProps<'/[locale]'>) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations('Site');
  return (
    // O script escolhe `data-theme` antes do React, por isso o atributo pode diferir do servidor.
    <html lang={locale} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <NextIntlClientProvider>
          <ThemeProvider>
            <a className="skip" href="#conteudo">
              {t('skip')}
            </a>
            <Header />
            <main id="conteudo" tabIndex={-1}>
              {children}
            </main>
            <NavLinks className="dock" icons />
          </ThemeProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
