export type Theme = 'dark' | 'light';

export interface ThemePrefs {
  /** Última escolha feita à mão. */
  theme: Theme;
  /** Troca o tema pelo horário. */
  auto: boolean;
  /** Horários locais, no formato `HH:mm`. */
  lightFrom: string;
  darkFrom: string;
  /** Com `auto` ligado, a escolha feita à mão vale até este instante. */
  manualUntil: number | null;
}

export const STORAGE_KEY = 'mf-theme';

export const defaultPrefs: ThemePrefs = {
  theme: 'dark',
  auto: false,
  lightFrom: '07:00',
  darkFrom: '18:00',
  manualUntil: null,
};

/**
 * Tema que vale em um instante, no fuso do aparelho.
 *
 * `themeScript` envia o texto desta função ao navegador. Por isso ela não pode usar nada de fora dela.
 */
export function resolveTheme(prefs: ThemePrefs, now: Date): Theme {
  if (!prefs.auto || (prefs.manualUntil !== null && now.getTime() < prefs.manualUntil)) {
    return prefs.theme === 'light' ? 'light' : 'dark';
  }
  const time = [now.getHours(), now.getMinutes()].map((n) => String(n).padStart(2, '0')).join(':');
  const afterLight = time >= prefs.lightFrom;
  const beforeDark = time < prefs.darkFrom;
  const isDay =
    prefs.lightFrom < prefs.darkFrom ? afterLight && beforeDark : afterLight || beforeDark;
  return isDay ? 'light' : 'dark';
}

/** Próximo instante em que o horário troca o tema. */
export function nextSwitch(prefs: ThemePrefs, now: Date): Date {
  const times = [prefs.lightFrom, prefs.darkFrom].map((time) => {
    const [hours = 0, minutes = 0] = time.split(':').map(Number);
    const date = new Date(now);
    date.setHours(hours, minutes, 0, 0);
    if (date <= now) {
      date.setDate(date.getDate() + 1);
      date.setHours(hours, minutes, 0, 0);
    }
    return date;
  });
  return times.reduce((a, b) => (a < b ? a : b));
}

export const isTime = (value: unknown): value is string =>
  typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

/** Confere preferências que vieram de fora. */
export function isThemePrefs(value: unknown): value is ThemePrefs {
  if (typeof value !== 'object' || value === null) return false;
  const { theme, auto, lightFrom, darkFrom, manualUntil } = value as Record<keyof ThemePrefs, unknown>;
  return (
    (theme === 'dark' || theme === 'light') &&
    typeof auto === 'boolean' &&
    isTime(lightFrom) &&
    isTime(darkFrom) &&
    lightFrom !== darkFrom &&
    (manualUntil === null || (Number.isInteger(manualUntil) && Math.abs(Number(manualUntil)) <= 8.64e15))
  );
}

/** Lê o que foi guardado. Um valor inválido volta para o padrão. */
export function parsePrefs(raw: string | null): ThemePrefs {
  let saved: Partial<Record<keyof ThemePrefs, unknown>> = {};
  try {
    saved = JSON.parse(raw ?? '{}') ?? {};
  } catch {
    // Mantém o padrão.
  }
  const { theme, auto, lightFrom, darkFrom, manualUntil } = saved;
  const validTimes = isTime(lightFrom) && isTime(darkFrom) && lightFrom !== darkFrom;
  return {
    theme: theme === 'light' ? 'light' : 'dark',
    auto: auto === true,
    lightFrom: validTimes ? lightFrom : defaultPrefs.lightFrom,
    darkFrom: validTimes ? darkFrom : defaultPrefs.darkFrom,
    manualUntil: typeof manualUntil === 'number' ? manualUntil : null,
  };
}

/** Aplica o tema antes da primeira pintura, para a página não piscar. */
export const themeScript = `try{const p=JSON.parse(localStorage.getItem('${STORAGE_KEY}'));if(p)document.documentElement.dataset.theme=(${resolveTheme})(p,new Date())}catch{}`;
