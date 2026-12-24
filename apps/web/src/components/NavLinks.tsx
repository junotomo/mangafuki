'use client';

import { useTranslations } from 'next-intl';
import { Link, usePathname } from '@/i18n/navigation';
import { Icon } from './Icon';

const items = [
  { href: '/', label: 'home', icon: 'home' },
  { href: '/conta', label: 'account', icon: 'user' },
] as const;

/** Links principais: no topo em telas largas, embaixo no celular. */
export function NavLinks({ className, icons = false }: { className?: string; icons?: boolean }) {
  const t = useTranslations('Nav');
  const pathname = usePathname();
  return (
    <nav className={className} aria-label={t('label')}>
      {items.map(({ href, label, icon }) => (
        <Link key={href} href={href} aria-current={pathname === href ? 'page' : undefined}>
          {icons && <Icon name={icon} />}
          {t(label)}
        </Link>
      ))}
    </nav>
  );
}
