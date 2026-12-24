import { expect, test } from 'vitest';
import { defaultPrefs } from '@/theme/theme';
import { parseChange } from './rules';

test('aceita cada preferência sozinha ou junto com as outras', () => {
  for (const change of [
    { notify: false },
    { locale: 'es' },
    { readingLanguage: 'ja' },
    { theme: { ...defaultPrefs, manualUntil: Date.now() } },
    { theme: defaultPrefs, locale: 'en', notify: true },
  ]) {
    expect(parseChange(change)).toEqual(change);
  }
});

const invalid: unknown[] = [
  null,
  'escuro',
  [],
  {},
  { notify: 'sim' },
  { locale: 'fr' },
  { readingLanguage: 'es' },
  { userId: 'outra-pessoa' },
  { notify: true, constructor: true },
  { theme: 'dark' },
  { theme: { ...defaultPrefs, theme: 'azul' } },
  { theme: { ...defaultPrefs, lightFrom: '25:00' } },
  { theme: { ...defaultPrefs, darkFrom: defaultPrefs.lightFrom } },
  { theme: { ...defaultPrefs, manualUntil: 1e300 } },
];

test('recusa valores errados, desconhecidos ou vazios', () => {
  for (const value of invalid) expect(parseChange(value), JSON.stringify(value)).toBeNull();
});
