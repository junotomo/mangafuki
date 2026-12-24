'use client';

import { Button } from 'mangafuki-ds';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { Link, usePathname, useRouter } from '@/i18n/navigation';
import header from '@/components/Header.module.css';
import { Icon } from '@/components/Icon';
import { authClient } from './client';

interface EntryLinkProps {
  to: '/entrar' | '/criar-conta';
  variant?: 'primary';
  children: ReactNode;
}

/** Leva a Entrar ou Criar conta e volta para a página de onde a pessoa saiu. */
export function EntryLink({ to, variant, children }: EntryLinkProps) {
  const pathname = usePathname();
  const router = useRouter();
  const query = pathname === '/' ? undefined : { voltar: pathname };
  return (
    <Button asChild variant={variant}>
      <Link
        href={{ pathname: to, query }}
        onClick={(event) => {
          const { search } = window.location;
          if (!search || event.ctrlKey || event.metaKey || event.shiftKey) return;
          // Os filtros da biblioteca ficam no endereço e precisam voltar também.
          event.preventDefault();
          router.push({ pathname: to, query: { voltar: pathname + search } });
        }}
      >
        {children}
      </Link>
    </Button>
  );
}

function SignInLink() {
  const t = useTranslations('Auth');
  return (
    <EntryLink to="/entrar" variant="primary">
      {t('signIn')}
    </EntryLink>
  );
}

/** Atalho do administrador no topo. No celular, o link fica embaixo. */
export function AddChaptersLink() {
  const t = useTranslations('Nav');
  const { data } = authClient.useSession();
  if (data?.user.role !== 'admin') return null;
  return (
    <Button asChild className={header.add}>
      <Link href="/adicionar">
        <Icon name="plus" />
        {t('addChapters')}
      </Link>
    </Button>
  );
}

/** No topo: Entrar, ou a inicial de quem já entrou. */
export function HeaderAccount() {
  const t = useTranslations('Nav');
  const { data, isPending } = authClient.useSession();
  if (isPending) return <span className={header.face} aria-hidden="true" />;
  if (!data) return <SignInLink />;
  return (
    <Link className={header.face} href="/conta" aria-label={t('yourAccount', { name: data.user.name })}>
      <span aria-hidden="true">{[...data.user.name][0]?.toUpperCase()}</span>
    </Link>
  );
}

/** Na tela Conta: Entrar ou Sair. */
export function AccountDoor() {
  const t = useTranslations('Auth');
  const router = useRouter();
  const { data, isPending } = authClient.useSession();
  if (isPending) return null;
  if (!data) return <SignInLink />;
  return (
    <Button
      onClick={async () => {
        const { error } = await authClient.signOut();
        if (error) return;
        // Ler não pede conta, então quem sai continua no site.
        router.push('/');
        // O botão de voltar não pode mostrar as páginas de quem saiu.
        router.refresh();
      }}
    >
      {t('signOut')}
    </Button>
  );
}
