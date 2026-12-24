'use client';

import { createContext, type ReactNode, useContext, useEffect, useSyncExternalStore } from 'react';
import { createThemeStore, type ThemeState, type ThemeStore } from './store';
import { defaultPrefs, STORAGE_KEY, type ThemePrefs } from './theme';

let browserStore: ThemeStore | undefined;

function getStore(): ThemeStore {
  browserStore ??= createThemeStore({
    storage: {
      getItem: (key) => window.localStorage.getItem(key),
      setItem: (key, value) => window.localStorage.setItem(key, value),
    },
    apply: (theme) => {
      document.documentElement.dataset.theme = theme;
    },
  });
  return browserStore;
}

const serverState: ThemeState = { prefs: defaultPrefs, theme: defaultPrefs.theme };
const ThemeContext = createContext<ThemeState>(serverState);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const state = useSyncExternalStore(
    (listener) => getStore().subscribe(listener),
    () => getStore().getState(),
    () => serverState,
  );

  useEffect(() => {
    const store = getStore();
    // Os temporizadores param com o aparelho suspenso, então a hora é conferida na volta.
    const onVisible = () => document.visibilityState === 'visible' && store.refresh();
    const onStorage = (event: StorageEvent) => event.key === STORAGE_KEY && store.refresh();
    store.refresh();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('storage', onStorage);
    return () => {
      store.stop();
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  return <ThemeContext value={state}>{children}</ThemeContext>;
}

export const useTheme = () => useContext(ThemeContext);

/** Ações do tema, para usar em eventos e efeitos. */
export const themeActions = {
  getPrefs: () => getStore().getState().prefs,
  onChoice: (listener: (prefs: ThemePrefs) => void) => getStore().onChoice(listener),
  adopt: (prefs: ThemePrefs) => getStore().adopt(prefs),
  setTheme: (theme: ThemeState['theme']) => getStore().setTheme(theme),
  setAuto: (auto: boolean) => getStore().setAuto(auto),
  setTimes: (lightFrom: string, darkFrom: string) => getStore().setTimes(lightFrom, darkFrom),
};

/** O leitor usa isto para o horário não trocar o tema no meio de um capítulo. */
export function HoldTheme() {
  useEffect(() => getStore().hold(), []);
  return null;
}
