import { isPageLanguage, type PageLanguage } from '@/catalog/rules';

/** Escolhas do leitor. Ficam em cookies para o servidor já mandar a página certa. */
export const LANGUAGE_COOKIE = 'mf-leitura';
export const MODE_COOKIE = 'mf-modo';

export type ReadingMode = 'page' | 'scroll';
export const DEFAULT_LANGUAGE: PageLanguage = 'en';

const YEAR = 365 * 24 * 60 * 60;

/** Só no navegador. */
export function remember(name: string, value: string) {
  document.cookie = `${name}=${value}; path=/; max-age=${YEAR}; samesite=lax`;
}

const recall = (name: string) =>
  document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`))?.[1];

/** Só no navegador. Devolve `null` se a pessoa ainda não escolheu. */
export function rememberedLanguage(): PageLanguage | null {
  const value = recall(LANGUAGE_COOKIE);
  return isPageLanguage(value) ? value : null;
}

/** Só no navegador. */
export const rememberedMode = (): ReadingMode => (recall(MODE_COOKIE) === 'scroll' ? 'scroll' : 'page');
