export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 128;
export const NAME_MAX = 40;

/**
 * Caminho para voltar depois de entrar, sem o idioma.
 * Aceita só endereços deste site, para um link não levar a pessoa a outro lugar.
 */
export function safeReturnPath(value: string | null | undefined): string {
  const base = 'http://site.invalid';
  if (!value?.startsWith('/')) return '/';
  try {
    const url = new URL(value, base);
    return url.origin === base ? url.pathname + url.search : '/';
  } catch {
    return '/';
  }
}
