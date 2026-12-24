import { expect, test } from 'vitest';
import { safeReturnPath } from './rules';

test('volta para uma página do site', () => {
  expect(safeReturnPath('/conta')).toBe('/conta');
  expect(safeReturnPath('/busca?q=a')).toBe('/busca?q=a');
});

test.each([null, '', 'conta', 'https://mau.example', '//mau.example', '/\\mau.example', '/\t/mau.example', 'javascript:alert(1)'])(
  'recusa %j',
  (value) => {
    expect(safeReturnPath(value)).toBe('/');
  },
);
