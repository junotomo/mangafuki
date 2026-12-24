import { nextSwitch, parsePrefs, resolveTheme, STORAGE_KEY, type Theme, type ThemePrefs } from './theme';

export interface ThemeState {
  prefs: ThemePrefs;
  theme: Theme;
}

interface Options {
  storage: Pick<Storage, 'getItem' | 'setItem'>;
  /** Mostra o tema na página. */
  apply: (theme: Theme) => void;
}

/** Guarda as preferências de tema e troca o tema quando chega a hora. */
export function createThemeStore({ storage, apply }: Options) {
  const listeners = new Set<() => void>();
  let holds = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let state = load();

  function load(): ThemeState {
    let raw: string | null = null;
    try {
      raw = storage.getItem(STORAGE_KEY);
    } catch {
      // Sem acesso ao armazenamento, valem as preferências padrão.
    }
    const prefs = parsePrefs(raw);
    return { prefs, theme: resolveTheme(prefs, new Date()) };
  }

  function show(next: ThemeState) {
    state = next;
    apply(state.theme);
    clearTimeout(timer);
    if (state.prefs.auto) {
      const now = new Date();
      timer = setTimeout(refresh, nextSwitch(state.prefs, now).getTime() - now.getTime());
    }
    for (const listener of listeners) listener();
  }

  /** Relê as preferências e a hora. Durante a leitura de um capítulo, o tema fica como está. */
  function refresh() {
    const next = load();
    show(holds > 0 ? { ...next, theme: state.theme } : next);
  }

  function save(prefs: ThemePrefs, theme = resolveTheme(prefs, new Date())) {
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // A escolha vale até a página fechar.
    }
    show({ prefs, theme });
  }

  return {
    getState: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    refresh,
    /** Escolha feita à mão. Com o horário ligado, vale até a próxima troca. */
    setTheme(theme: Theme) {
      const { prefs } = state;
      const manualUntil = prefs.auto ? nextSwitch(prefs, new Date()).getTime() : null;
      save({ ...prefs, theme, manualUntil }, theme);
    },
    /** Desligar o horário mantém o tema que está na tela. */
    setAuto(auto: boolean) {
      save({ ...state.prefs, auto, theme: state.theme, manualUntil: null });
    },
    setTimes(lightFrom: string, darkFrom: string) {
      save({ ...state.prefs, lightFrom, darkFrom, manualUntil: null });
    },
    /** Segura o tema enquanto um capítulo está aberto. Devolve a função que solta. */
    hold() {
      holds += 1;
      let released = false;
      return () => {
        if (released) return;
        released = true;
        holds -= 1;
        if (holds === 0) refresh();
      };
    },
    stop: () => clearTimeout(timer),
  };
}

export type ThemeStore = ReturnType<typeof createThemeStore>;
