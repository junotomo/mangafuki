'use client';

import { useTranslations } from 'next-intl';
import { authClient } from '@/auth/client';
import { Link, usePathname } from '@/i18n/navigation';
import { Icon } from './Icon';

const items = [
  { href: '/', label: 'home', icon: 'home' },
  { href: '/biblioteca', label: 'library', icon: 'library' },
  { href: '/adicionar', label: 'add', icon: 'plus' },
  { href: '/conta', label: 'account', icon: 'user' },
] as const;

/** Links principais: no topo em telas largas, embaixo no celular. */
export function NavLinks({ className, icons = false }: { className?: string; icons?: boolean }) {
  const t = useTranslations('Nav');
  const pathname = usePathname();
  const isAdmin = authClient.useSession().data?.user.role === 'admin';
  // No topo, o botão Adicionar capítulos ocupa o lugar deste link.
  const visible = items.filter(({ href }) => href !== '/adicionar' || (icons && isAdmin));
  return (
    <nav className={className} aria-label={t('label')}>
      {visible.map(({ href, label, icon }) => (
        <Link key={href} href={href} aria-current={pathname === href ? 'page' : undefined}>
          {icons && <Icon name={icon} />}
          {t(label)}
        </Link>
      ))}
    </nav>
  );
}
