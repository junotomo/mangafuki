'use client';

import { Button, TextField } from 'mangafuki-ds';
import { useTranslations } from 'next-intl';
import { type FormEvent, type ReactNode, useState } from 'react';
import styles from './auth.module.css';
import { NAME_MAX, PASSWORD_MAX, PASSWORD_MIN } from './rules';

const fields = {
  name: { type: 'text', autoComplete: 'nickname', maxLength: NAME_MAX },
  email: { type: 'email', autoComplete: 'email', maxLength: 254 },
  password: { type: 'password', autoComplete: 'current-password', maxLength: PASSWORD_MAX },
  newPassword: { type: 'password', autoComplete: 'new-password', maxLength: PASSWORD_MAX },
} as const;

type FieldName = keyof typeof fields;
export type Failure = { code?: string; status?: number } | null | undefined;

/** Texto de erro para a resposta do servidor. */
function failureKey({ code, status }: NonNullable<Failure>) {
  if (status === 429) return 'tooMany';
  if (code === 'INVALID_EMAIL_OR_PASSWORD') return 'wrongLogin';
  if (code?.startsWith('USER_ALREADY_EXISTS')) return 'emailTaken';
  if (code === 'INVALID_TOKEN') return 'expiredLink';
  return 'failed';
}

function fieldKey(name: FieldName, value: string) {
  if (!value.trim()) return 'required';
  if (name === 'email' && !/^\S+@\S+\.\S+$/.test(value)) return 'invalidEmail';
  if (name === 'newPassword' && value.length < PASSWORD_MIN) return 'shortPassword';
  return undefined;
}

interface Props<Name extends FieldName> {
  names: readonly Name[];
  submitLabel: string;
  /** Devolve o erro do servidor, ou nada quando deu certo. */
  onSubmit: (values: Record<Name, string>) => Promise<Failure>;
  /** Valores que já aparecem nos campos. */
  initial?: Partial<Record<Name, string>>;
  /** Fica entre os campos e o botão. */
  children?: ReactNode;
}

/** Formulário das telas de conta, com os mesmos campos e mensagens em todas. */
export function AuthForm<Name extends FieldName>({
  names,
  submitLabel,
  onSubmit,
  initial,
  children,
}: Props<Name>) {
  const t = useTranslations('Auth');
  const [errors, setErrors] = useState<Partial<Record<FieldName, string>>>({});
  const [failure, setFailure] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const values = Object.fromEntries(
      names.map((name) => [name, String(data.get(name) ?? '')]),
    ) as Record<Name, string>;
    const found: Partial<Record<FieldName, string>> = {};
    for (const name of names) {
      const key = fieldKey(name, values[name]);
      if (key) found[name] = t(key, { min: PASSWORD_MIN });
    }
    setErrors(found);
    setFailure(undefined);
    const firstWrong = names.find((name) => found[name]);
    if (firstWrong) {
      (form.elements.namedItem(firstWrong) as HTMLInputElement).focus();
      return;
    }
    setBusy(true);
    const problem = await onSubmit(values).catch((): Failure => ({}));
    setBusy(false);
    if (problem) setFailure(t(failureKey(problem)));
  }

  return (
    // `post` evita que a senha vá para o endereço se o envio acontecer antes de a página carregar.
    <form className={styles.form} method="post" noValidate onSubmit={submit}>
      {names.map((name) => (
        <TextField
          key={name}
          name={name}
          label={t(name as FieldName)}
          defaultValue={initial?.[name]}
          error={errors[name]}
          hint={name === 'name' ? t('nameHint') : name === 'newPassword' ? t('passwordHint', { min: PASSWORD_MIN }) : undefined}
          {...fields[name]}
        />
      ))}
      {children}
      {failure && (
        <p className={styles.failure} role="alert">
          {failure}
        </p>
      )}
      <Button type="submit" variant="primary" disabled={busy}>
        {submitLabel}
      </Button>
    </form>
  );
}
