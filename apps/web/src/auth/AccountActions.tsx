'use client';

import { Button } from 'mangafuki-ds';
import { useTranslations } from 'next-intl';
import { Link, usePathname, useRouter } from '@/i18n/navigation';
import header from '@/components/Header.module.css';
import { authClient } from './client';

/** Leva a Entrar e volta para a página de onde a pessoa saiu. */
function SignInLink() {
  const t = useTranslations('Auth');
  const pathname = usePathname();
  const query = pathname === '/' ? undefined : { voltar: pathname };
  return (
    <Button asChild variant="primary">
      <Link href={{ pathname: '/entrar', query }}>{t('signIn')}</Link>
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
        if (!error) router.push('/entrar');
      }}
    >
      {t('signOut')}
    </Button>
  );
}
