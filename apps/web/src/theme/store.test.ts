import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { createThemeStore, type ThemeStore } from './store';
import { defaultPrefs } from './theme';

const minutes = (n: number) => n * 60_000;
let saved: Map<string, string>;
let shown: string;
let store: ThemeStore;

function open(time: string) {
  vi.setSystemTime(new Date(`2026-12-10T${time}:00`));
  store?.stop();
  store = createThemeStore({
    storage: {
      getItem: (key) => saved.get(key) ?? null,
      setItem: (key, value) => void saved.set(key, value),
    },
    apply: (theme) => {
      shown = theme;
    },
  });
  store.refresh();
}

beforeEach(() => {
  vi.useFakeTimers();
  saved = new Map();
});

afterEach(() => {
  store.stop();
  vi.useRealTimers();
});

test('começa escuro e guarda a escolha', () => {
  open('12:00');
  expect(shown).toBe('dark');
  store.setTheme('light');
  open('23:00');
  expect(shown).toBe('light');
});

test('troca sozinho quando chega o horário', () => {
  open('17:58');
  store.setAuto(true);
  expect(shown).toBe('light');
  vi.advanceTimersByTime(minutes(2));
  expect(shown).toBe('dark');
  vi.advanceTimersByTime(minutes(13 * 60));
  expect(shown).toBe('light');
});

test('a escolha à mão vale até a próxima troca', () => {
  open('10:00');
  store.setAuto(true);
  store.setTheme('dark');
  vi.advanceTimersByTime(minutes(60));
  expect(shown).toBe('dark');
  vi.advanceTimersByTime(minutes(20 * 60)); // 7h do dia seguinte
  expect(shown).toBe('light');
});

test('com um capítulo aberto, espera o leitor sair', () => {
  open('17:58');
  store.setAuto(true);
  const release = store.hold();
  vi.advanceTimersByTime(minutes(30));
  store.refresh();
  expect(shown).toBe('light');
  release();
  expect(shown).toBe('dark');
});

test('com um capítulo aberto, o botão ainda troca o tema', () => {
  open('17:58');
  store.setAuto(true);
  const release = store.hold();
  store.setTheme('dark');
  expect(shown).toBe('dark');
  release();
});

test('desligar o horário mantém o tema da tela', () => {
  open('12:00');
  store.setAuto(true);
  expect(shown).toBe('light');
  store.setAuto(false);
  vi.advanceTimersByTime(minutes(12 * 60));
  expect(shown).toBe('light');
});

test('usa as preferências da conta sem tratá-las como escolha nova', () => {
  open('12:00');
  const choices: string[] = [];
  store.onChoice((prefs) => choices.push(prefs.theme));
  store.adopt({ ...defaultPrefs, theme: 'light' });
  expect(shown).toBe('light');
  expect(choices).toEqual([]);
  store.setTheme('dark');
  expect(choices).toEqual(['dark']);
});

test('com um capítulo aberto, as preferências da conta esperam o leitor sair', () => {
  open('12:00');
  const release = store.hold();
  store.adopt({ ...defaultPrefs, theme: 'light' });
  expect(shown).toBe('dark');
  release();
  expect(shown).toBe('light');
});

test('funciona quando o navegador bloqueia o armazenamento', () => {
  const blocked = () => {
    throw new Error('bloqueado');
  };
  store = createThemeStore({ storage: { getItem: blocked, setItem: blocked }, apply: (t) => (shown = t) });
  store.setTheme('light');
  expect(shown).toBe('light');
});
