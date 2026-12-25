import { expect, test } from 'vitest';
import { mergeChapters, readWorkLink, siteName } from './official';

const version = (chapter: string | null, translatedLanguage: string, title: string, day: number, externalUrl?: string) => ({
  attributes: { chapter, translatedLanguage, title, readableAt: `2026-01-0${day}T00:00:00+00:00`, externalUrl },
});
const plus = 'https://mangaplus.shueisha.co.jp/viewer/1';

test('cada capítulo aparece uma vez, com o título no idioma preferido e o link da editora', () => {
  const numbers = { volumes: { 1: { chapters: { a: { chapter: '1' }, b: { chapter: '2.5' }, c: { chapter: '10' } } } } };
  const versions = [
    version('10', 'en', 'Rain', 2, plus),
    version('10', 'pt-br', 'chuvaa', 3),
    version('10', 'fr', 'Pluie', 1, 'https://www.viz.com/1'),
    version('2.5', 'en', 'Extra', 4, 'https://scans.test/ler'),
    version(null, 'en', 'Avulso', 1, plus),
    version('3', 'en', 'Retirado', 5),
  ];
  expect(mergeChapters(numbers, versions, ['pt-br', 'en'])).toEqual([
    { number: 10, title: 'chuvaa', date: '2026-01-02T00:00:00+00:00', url: plus },
    { number: 3, title: 'Retirado', date: '2026-01-05T00:00:00+00:00', url: '' },
    { number: 2.5, title: 'Extra', date: '2026-01-04T00:00:00+00:00', url: '' },
    { number: 1, title: '', date: '', url: '' },
  ]);
});

test('o site da obra é o oficial em inglês ou o japonês, sem redes sociais', () => {
  const work = (links: unknown) => readWorkLink({ data: { attributes: { links } } });
  expect(work({ engtl: 'https://yenpress.com/a', raw: 'https://pocket.test/b' })).toBe('https://yenpress.com/a');
  expect(work({ raw: 'https://pocket.test/b' })).toBe('https://pocket.test/b');
  expect(work({ engtl: 'javascript:alert(1)', raw: 'https://twitter.com/a' })).toBeNull();
  expect(work(null)).toBeNull();
});

test('o nome do site é o da editora ou o endereço', () => {
  expect(siteName('https://www.viz.com/a')).toBe('VIZ');
  expect(siteName('https://yenpress.com/a')).toBe('yenpress.com');
});
