import { expect, test } from 'vitest';
import { dayOf, periodStarts } from './periods';

const at = (local: string) => new Date(`${local}-03:00`);

test('o dia vira à meia-noite de São Paulo', () => {
  expect(dayOf(at('2026-12-24T23:59:59'))).toBe('2026-12-24');
  expect(dayOf(at('2026-12-25T00:00:00'))).toBe('2026-12-25');
});

test('a semana começa na segunda-feira', () => {
  expect(periodStarts(at('2026-12-27T23:59:59')).week).toBe('2026-12-21');
  expect(periodStarts(at('2026-12-28T00:00:00')).week).toBe('2026-12-28');
});

test('o mês e o ano recomeçam sozinhos, e a semana pode vir do ano anterior', () => {
  expect(periodStarts(at('2026-11-30T23:59:59'))).toEqual({
    week: '2026-11-30',
    month: '2026-11-01',
    year: '2026-01-01',
  });
  expect(periodStarts(at('2027-01-01T00:00:00'))).toEqual({
    week: '2026-12-28',
    month: '2027-01-01',
    year: '2027-01-01',
  });
});
