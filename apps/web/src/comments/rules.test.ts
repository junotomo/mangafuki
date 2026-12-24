import { expect, test } from 'vitest';
import { cleanText, textProblem } from './rules';

test('limpa as pontas e os caracteres de controle, sem mexer nas linhas', () => {
  expect(cleanText('  oi\r\ntudo\u0000bem\n\n')).toBe('oi\ntudo bem');
  expect(cleanText('<b>oi</b>')).toBe('<b>oi</b>');
});

test('recusa texto vazio, invisível ou longo demais', () => {
  for (const text of ['', '\n', '\u200b\u200b']) expect(textProblem(cleanText(text))).toBe('empty');
  expect(textProblem('a'.repeat(2000))).toBeNull();
  expect(textProblem('a'.repeat(2001))).toBe('tooLong');
});
