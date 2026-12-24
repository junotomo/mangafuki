import { expect, test } from 'vitest';
import { chapterState, numberFromFileName, pageNames, readChapterNumber } from './rules';

test.each([
  ['ultimo_trem_06.cbz', 6],
  ['vol2 ch 10.5.zip', 10.5],
  ['v2_ch_009.cbz', 9],
  ['Mangá Capítulo 12.cbz', 12],
  ['Vol.03 Ch.021 [2024].cbz', 21],
  ['第１２話.zip', 12],
  ['c7.cbz', 7],
  ['100.cbz', 100],
  ['obra v03.cbz', null],
  ['sem número.cbz', null],
])('%s tem o número %s', (name, number) => {
  expect(numberFromFileName(name)).toBe(number);
});

test('lê o número digitado', () => {
  expect(readChapterNumber(' 10,5 ')).toBe(10.5);
  expect(readChapterNumber('0')).toBe(0);
  for (const text of ['', '-1', '1.234', '1e3', 'seis']) expect(readChapterNumber(text)).toBeNull();
});

test('ordena as páginas pelo número e ignora o resto', () => {
  expect(
    pageNames(['p/10.jpg', 'p/2.PNG', 'p/1.webp', 'p/', 'leia.txt', '__MACOSX/p/1.jpg', 'p/._1.jpg']),
  ).toEqual(['p/1.webp', 'p/2.PNG', 'p/10.jpg']);
});

test('um capítulo com inglês é Translated', () => {
  expect(chapterState(['ja'])).toBe('raw');
  expect(chapterState(['ja', 'en'])).toBe('translated');
});
