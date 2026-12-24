import type { Locale } from 'next-intl';
import { setRequestLocale } from 'next-intl/server';
import { Header } from '@/components/Header';
import { NavLinks } from '@/components/NavLinks';
import { AccountLocale } from '@/preferences/client';

/** Páginas com o topo do site e os links do celular. */
export default async function SiteLayout({ children, params }: LayoutProps<'/[locale]'>) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  return (
    <>
      <AccountLocale />
      <Header />
      <main id="conteudo" tabIndex={-1}>
        {children}
      </main>
      <NavLinks className="dock" icons />
    </>
  );
}
