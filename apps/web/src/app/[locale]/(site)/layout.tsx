import type { Locale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Header } from '@/components/Header';
import { NavLinks } from '@/components/NavLinks';
import { AccountLocale } from '@/preferences/client';

/** Páginas com o topo do site e os links do celular. */
export default async function SiteLayout({ children, params }: LayoutProps<'/[locale]'>) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const t = await getTranslations('Mangadex');
  return (
    <>
      <AccountLocale />
      <Header />
      <main id="conteudo" tabIndex={-1}>
        {children}
      </main>
      {/* As regras da API do MangaDex pedem o crédito. */}
      <footer className="credit">{t('credit')}</footer>
      <NavLinks className="dock" icons />
    </>
  );
}
