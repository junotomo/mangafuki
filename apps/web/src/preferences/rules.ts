import { hasLocale, type Locale } from 'next-intl';
import { routing } from '@/i18n/routing';
import { isThemePrefs, type ThemePrefs } from '@/theme/theme';

/** Escolhas que acompanham a conta em todos os aparelhos. */
export interface Preferences {
  theme: ThemePrefs;
  /** Idioma da interface. */
  locale: Locale;
  /** Avisar quando sair capítulo novo dos favoritos. */
  notify: boolean;
}

export type PreferencesChange = Partial<Preferences>;

const checks: Record<keyof Preferences, (value: unknown) => boolean> = {
  theme: isThemePrefs,
  locale: (value) => hasLocale(routing.locales, value),
  notify: (value) => typeof value === 'boolean',
};

/** Confere uma mudança que veio do navegador. Devolve `null` se algo estiver errado ou sobrando. */
export function parseChange(value: unknown): PreferencesChange | null {
  if (typeof value !== 'object' || value === null) return null;
  const entries = Object.entries(value);
  const valid = entries.every(
    ([key, item]) => Object.hasOwn(checks, key) && checks[key as keyof Preferences](item),
  );
  return valid && entries.length > 0 ? (value as PreferencesChange) : null;
}
