import { beforeEach, expect, test, vi } from 'vitest';
import { defaultPrefs, type ThemePrefs } from '@/theme/theme';
import type { Preferences, PreferencesChange } from './rules';
import { createSync } from './sync';

const light: ThemePrefs = { ...defaultPrefs, theme: 'light' };
const inAccount: Preferences = {
  theme: light,
  locale: 'en',
  readingLanguage: 'en',
  notify: false,
};
const settle = () => vi.waitFor(() => new Promise((done) => setTimeout(done)));

/** Contas do servidor de mentira. */
let accounts: Record<string, Preferences | undefined>;
let current: string;
let online: boolean;
let shownTheme: ThemePrefs;
let saves: PreferencesChange[];
let sync: ReturnType<typeof createSync>;

const open = (user: string | null) => {
  if (user) current = user;
  sync.setUser(user);
  return settle();
};

beforeEach(() => {
  accounts = {};
  current = '';
  online = true;
  shownTheme = defaultPrefs;
  saves = [];
  sync = createSync({
    async load() {
      if (!online) throw new Error('sem conexão');
      return accounts[current] ?? null;
    },
    async save(change) {
      if (!online) throw new Error('sem conexão');
      saves.push(change);
      const base = accounts[current] ?? {
        theme: defaultPrefs,
        locale: 'pt-BR',
        readingLanguage: 'en',
        notify: true,
      };
      return (accounts[current] = { ...base, ...change });
    },
    local: () => ({ theme: shownTheme, locale: 'es', readingLanguage: 'ja' }),
    apply: ({ theme }) => {
      shownTheme = theme;
    },
  });
});

test('uma conta nova recebe as escolhas do navegador', async () => {
  shownTheme = light;
  await open('bia');
  expect(accounts.bia).toEqual({
    theme: light,
    locale: 'es',
    readingLanguage: 'ja',
    notify: true,
  });
  expect(sync.getState().preferences).toEqual(accounts.bia);
});

test('em uma conta com escolhas, valem as da conta', async () => {
  accounts.bia = inAccount;
  await open('bia');
  expect(shownTheme).toEqual(light);
  expect(sync.getState().preferences).toEqual(inAccount);
  expect(saves).toEqual([]);
});

test('o que um visitante escolhe não muda a conta em que ele entra depois', async () => {
  accounts.bia = inAccount;
  await open(null);
  sync.change({ notify: true, theme: defaultPrefs });
  await open('bia');
  expect(accounts.bia).toEqual(inAccount);
});

test('uma escolha feita enquanto a conta carrega vale mais que a guardada', async () => {
  accounts.bia = inAccount;
  shownTheme = defaultPrefs;
  sync.change({ theme: defaultPrefs });
  await open('bia');
  expect(shownTheme).toEqual(defaultPrefs);
  expect(accounts.bia).toEqual({ ...inAccount, theme: defaultPrefs });
});

test('mudanças seguidas terminam na última', async () => {
  await open('bia');
  sync.change({ notify: false });
  sync.change({ notify: true });
  sync.change({ notify: false });
  expect(sync.getState().preferences?.notify).toBe(false);
  await settle();
  expect(accounts.bia?.notify).toBe(false);
});

test('sem conexão, avisa e guarda na próxima mudança', async () => {
  accounts.bia = inAccount;
  await open('bia');
  online = false;
  sync.change({ notify: true });
  await settle();
  expect(sync.getState()).toEqual({ preferences: { ...inAccount, notify: true }, failed: true });
  online = true;
  sync.change({ locale: 'es' });
  await settle();
  expect(accounts.bia).toEqual({ ...inAccount, notify: true, locale: 'es' });
  expect(sync.getState().failed).toBe(false);
});

test('sair e entrar com outra conta não mistura as escolhas', async () => {
  accounts.bia = inAccount;
  accounts.teo = { ...inAccount, locale: 'es', notify: true };
  await open('bia');
  online = false;
  sync.change({ notify: true });
  await settle();
  online = true;
  await open(null);
  expect(sync.getState()).toEqual({ preferences: null, failed: false });
  await open('teo');
  expect(sync.getState().preferences).toEqual(accounts.teo);
  expect(accounts.bia).toEqual(inAccount);
});
