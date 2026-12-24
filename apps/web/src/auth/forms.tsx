'use client';

import { Button } from 'mangafuki-ds';
import { useLocale, useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { type ComponentProps, useState } from 'react';
import { Link, useRouter } from '@/i18n/navigation';
import { AuthForm } from './AuthForm';
import styles from './auth.module.css';
import { authClient } from './client';
import { safeReturnPath } from './rules';

const useReturnPath = () => safeReturnPath(useSearchParams().get('voltar'));

/** Endereço para onde o Google devolve a pessoa. */
function useCallbackURL() {
  const locale = useLocale();
  return `/${locale}${useReturnPath()}`;
}

function GoogleButton({ callbackURL }: { callbackURL: string }) {
  const t = useTranslations('Auth');
  const locale = useLocale();
  return (
    <>
      <div className={styles.or}>{t('or')}</div>
      <Button
        onClick={() =>
          authClient.signIn.social({
            provider: 'google',
            callbackURL,
            errorCallbackURL: `/${locale}/entrar`,
          })
        }
      >
        {t('google')}
      </Button>
    </>
  );
}

interface FieldsProps {
  google: boolean;
  callbackURL: string;
  /** A conta já está aberta. */
  onDone: () => void;
}

/** Campos de entrar, iguais na tela e na janela. */
export function SignInFields({ google, callbackURL, onDone }: FieldsProps) {
  const t = useTranslations('Auth');
  return (
    <>
      <AuthForm
        names={['email', 'password']}
        submitLabel={t('signIn')}
        onSubmit={async (values) => {
          const { error } = await authClient.signIn.email(values);
          if (!error) onDone();
          return error;
        }}
      >
        <Link className={styles.forgot} href="/recuperar-senha">
          {t('forgot')}
        </Link>
      </AuthForm>
      {google && <GoogleButton callbackURL={callbackURL} />}
    </>
  );
}

/** Campos de criar conta, iguais na tela e na janela. */
export function SignUpFields({ google, callbackURL, onDone }: FieldsProps) {
  const t = useTranslations('Auth');
  return (
    <>
      <AuthForm
        names={['name', 'email', 'newPassword']}
        submitLabel={t('signUp')}
        onSubmit={async ({ name, email, newPassword }) => {
          const { error } = await authClient.signUp.email({ name, email, password: newPassword });
          if (!error) onDone();
          return error;
        }}
      />
      {google && <GoogleButton callbackURL={callbackURL} />}
    </>
  );
}

/** Mantém o caminho de volta ao trocar entre Entrar e Criar conta. */
function OtherDoor({ href, ...props }: { href: '/entrar' | '/criar-conta' } & ComponentProps<'a'>) {
  const returnPath = useReturnPath();
  const query = returnPath === '/' ? undefined : { voltar: returnPath };
  return <Link {...props} href={{ pathname: href, query }} />;
}

/** A conta é opcional: leva de volta para a página de onde a pessoa veio. */
function SkipLink() {
  const t = useTranslations('Auth');
  return (
    <p className={styles.other}>
      <Link href={useReturnPath()}>{t('skip')}</Link>
    </p>
  );
}

export function SignInForm({ google }: { google: boolean }) {
  const t = useTranslations('Auth');
  const router = useRouter();
  const returnPath = useReturnPath();
  const params = useSearchParams();
  return (
    <>
      {params.has('senha') && <p role="status">{t('passwordChanged')}</p>}
      {params.has('error') && (
        <p className={styles.failure} role="alert">
          {t('failed')}
        </p>
      )}
      <SignInFields google={google} callbackURL={useCallbackURL()} onDone={() => router.push(returnPath)} />
      <p className={styles.other}>{t('noAccount')}</p>
      <Button asChild>
        <OtherDoor href="/criar-conta">{t('register')}</OtherDoor>
      </Button>
      <SkipLink />
    </>
  );
}

export function SignUpForm({ google }: { google: boolean }) {
  const t = useTranslations('Auth');
  const router = useRouter();
  const returnPath = useReturnPath();
  return (
    <>
      <SignUpFields google={google} callbackURL={useCallbackURL()} onDone={() => router.push(returnPath)} />
      <p className={styles.other}>
        {t('hasAccount')} <OtherDoor href="/entrar">{t('signIn')}</OtherDoor>
      </p>
      <SkipLink />
    </>
  );
}

export function RequestResetForm() {
  const t = useTranslations('Auth');
  const locale = useLocale();
  const [sent, setSent] = useState(false);
  return (
    <>
      <AuthForm
        names={['email']}
        submitLabel={t('sendLink')}
        onSubmit={async ({ email }) => {
          setSent(false);
          const { error } = await authClient.requestPasswordReset({
            email,
            redirectTo: `/${locale}/nova-senha`,
          });
          setSent(!error);
          return error;
        }}
      />
      <p role="status">{sent && t('linkSent')}</p>
      <p className={styles.other}>
        <Link href="/entrar">{t('backToSignIn')}</Link>
      </p>
    </>
  );
}

export function NewPasswordForm() {
  const t = useTranslations('Auth');
  const router = useRouter();
  const token = useSearchParams().get('token');
  if (!token) {
    return (
      <>
        <p role="alert">{t('expiredLink')}</p>
        <p className={styles.other}>
          <Link href="/recuperar-senha">{t('askAgain')}</Link>
        </p>
      </>
    );
  }
  return (
    <AuthForm
      names={['newPassword']}
      submitLabel={t('savePassword')}
      onSubmit={async ({ newPassword }) => {
        const { error } = await authClient.resetPassword({ newPassword, token });
        if (!error) router.replace('/entrar?senha=nova');
        return error;
      }}
    />
  );
}
