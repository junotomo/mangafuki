import { expect, test } from 'vitest';
import en from '../../messages/en.json';
import es from '../../messages/es.json';
import pt from '../../messages/pt-BR.json';

type Tree = { [key: string]: string | Tree };

/** Lista cada texto como `Grupo.chave`, com as variáveis que ele usa. */
function entries(tree: Tree, prefix = ''): [string, string[]][] {
  return Object.entries(tree).flatMap(([key, value]) =>
    typeof value === 'string'
      ? [[prefix + key, (value.match(/\{\w+(?=[,}])/g) ?? []).sort()] as [string, string[]]]
      : entries(value, `${prefix}${key}.`),
  );
}

function blanks(tree: Tree): string[] {
  return Object.entries(tree).flatMap(([key, value]) =>
    typeof value === 'string' ? (value.trim() ? [] : [key]) : blanks(value),
  );
}

test.each([
  ['en', en],
  ['es', es],
])('%s tem as mesmas chaves e variáveis do português', (_, messages) => {
  expect(Object.fromEntries(entries(messages))).toEqual(Object.fromEntries(entries(pt)));
});

test('nenhum texto está vazio', () => {
  expect([pt, en, es].flatMap(blanks)).toEqual([]);
});
