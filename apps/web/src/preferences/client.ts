'use client';

import { hasLocale, useLocale } from 'next-intl';
import { useEffect, useSyncExternalStore } from 'react';
import { authClient } from '@/auth/client';
import { usePathname, useRouter } from '@/i18n/navigation';
import { routing } from '@/i18n/routing';
import { DEFAULT_LANGUAGE, LANGUAGE_COOKIE, remember, rememberedLanguage } from '@/reading/choices';
import { themeActions } from '@/theme/ThemeProvider';
import type { Preferences, PreferencesChange } from './rules';
import { createSync, type SyncState } from './sync';

async function request<T>(init?: RequestInit): Promise<T> {
  const response = await fetch('/api/preferencias', init);
  if (!response.ok) throw new Error(`Preferências: ${response.status}`);
  return response.json();
}

const sync = createSync({
  load: () => request<Preferences | null>(),
  save: (change) =>
    request<Preferences>({
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(change),
      // Termina de guardar mesmo se a pessoa sair da página logo depois de escolher.
      keepalive: true,
    }),
  local() {
    const { lang } = document.documentElement;
    return {
      theme: themeActions.getPrefs(),
      readingLanguage: rememberedLanguage() ?? DEFAULT_LANGUAGE,
      locale: hasLocale(routing.locales, lang) ? lang : routing.defaultLocale,
    };
  },
  apply({ theme, readingLanguage }) {
    themeActions.adopt(theme);
    remember(LANGUAGE_COOKIE, readingLanguage);
  },
});

const serverState: SyncState = { preferences: null, failed: false };

export const usePreferences = () =>
  useSyncExternalStore(sync.subscribe, sync.getState, () => serverState);

export const changePreferences = (change: PreferencesChange) => sync.change(change);

/** Liga as preferências à conta aberta. Fica uma vez no site, em todas as páginas. */
export function PreferencesSync() {
  const { data, isPending, error } = authClient.useSession();
  const userId = data?.user.id ?? null;

  useEffect(() => themeActions.onChoice((theme) => sync.change({ theme })), []);
  useEffect(() => {
    // Sem resposta do servidor, ainda não se sabe se há uma conta aberta.
    if (!isPending && !error) sync.setUser(userId);
  }, [userId, isPending, error]);
  return null;
}

/** Leva a pessoa para o idioma da conta. As telas de entrar ficam de fora, para não perder o caminho de volta. */
export function AccountLocale() {
  const current = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const saved = usePreferences().preferences?.locale;

  useEffect(() => {
    if (saved && saved !== current) {
      router.replace(pathname + window.location.search, { locale: saved });
    }
  }, [saved, current, pathname, router]);
  return null;
}
