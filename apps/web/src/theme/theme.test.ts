import { expect, test } from 'vitest';
import { defaultPrefs, nextSwitch, parsePrefs, resolveTheme, themeScript } from './theme';

const auto = { ...defaultPrefs, auto: true };
const at = (time: string, day = 10) => new Date(`2026-12-${day}T${time}:00`);

test.each([
  ['06:59', 'dark'],
  ['07:00', 'light'],
  ['17:59', 'light'],
  ['18:00', 'dark'],
])('às %s o horário padrão usa o tema %s', (time, theme) => {
  expect(resolveTheme(auto, at(time))).toBe(theme);
});

test.each([
  ['19:59', 'dark'],
  ['20:00', 'light'],
  ['00:00', 'light'],
  ['03:59', 'light'],
  ['04:00', 'dark'],
])('com o claro das 20h às 4h, às %s o tema é %s', (time, theme) => {
  expect(resolveTheme({ ...auto, lightFrom: '20:00', darkFrom: '04:00' }, at(time))).toBe(theme);
});

test('com o horário desligado, vale a última escolha', () => {
  expect(resolveTheme({ ...defaultPrefs, theme: 'dark' }, at('12:00'))).toBe('dark');
  expect(resolveTheme({ ...defaultPrefs, theme: 'light' }, at('23:00'))).toBe('light');
});

test('encontra a próxima troca, também no dia seguinte', () => {
  expect(nextSwitch(auto, at('10:00'))).toEqual(at('18:00'));
  expect(nextSwitch(auto, at('18:00'))).toEqual(at('07:00', 11));
});

test('troca valores inválidos pelo padrão', () => {
  expect(parsePrefs(null)).toEqual(defaultPrefs);
  expect(parsePrefs('{')).toEqual(defaultPrefs);
  expect(parsePrefs('null')).toEqual(defaultPrefs);
  expect(parsePrefs('{"auto":true,"lightFrom":"25:00","darkFrom":"18:00"}')).toEqual(auto);
  expect(parsePrefs('{"auto":true,"lightFrom":"09:00","darkFrom":"09:00"}')).toEqual(auto);
});

test('o script da página aplica o tema guardado', () => {
  const run = (saved: string | null) => {
    const document = { documentElement: { dataset: {} as { theme?: string } } };
    new Function('localStorage', 'document', themeScript)({ getItem: () => saved }, document);
    return document.documentElement.dataset.theme;
  };
  expect(run(JSON.stringify({ ...defaultPrefs, theme: 'light' }))).toBe('light');
  expect(run(null)).toBeUndefined();
  expect(run('{')).toBeUndefined();
});
