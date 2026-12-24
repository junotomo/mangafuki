import createMiddleware from 'next-intl/middleware';
import { routing } from './i18n/routing';

/** Leva cada endereço sem idioma para o idioma da pessoa. */
export default createMiddleware(routing);

export const config = {
  matcher: '/((?!api|_next|.*\\..*).*)',
};
