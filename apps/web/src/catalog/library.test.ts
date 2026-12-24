import { describe, expect, test } from 'vitest';
import { type CatalogItem, filterCatalog, filterQuery, readFilter, searchCatalog } from './library';

const now = new Date('2026-12-24T12:00:00Z');
const daysAgo = (days: number) => new Date(now.getTime() - days * 86_400_000);
const item = (title: string, changes: Partial<CatalogItem> = {}): CatalogItem => ({
  id: title,
  title,
  originalTitle: null,
  description: null,
  updatedAt: daysAgo(1),
  mangadexRating: null,
  mangadexChapter: null,
  chapterCount: 1,
  firstChapter: 1,
  languages: ['ja'],
  last: null,
  favorite: false,
  ...changes,
});
const items = [
  item('O carteiro da chuva', { originalTitle: '雨の配達人', updatedAt: daysAgo(3), chapterCount: 9 }),
  item('Água-viva', { languages: ['ja', 'en'], last: { number: 2, readAt: daysAgo(2) } }),
  item('Carta ao mar', { languages: ['en'], updatedAt: daysAgo(2), last: { number: 1, readAt: daysAgo(31) } }),
  item('Barco', { originalTitle: 'ガラス', updatedAt: daysAgo(4), favorite: true }),
];
const titles = (found: CatalogItem[]) => found.map(({ title }) => title);
const filtered = (query: Record<string, string>) =>
  titles(filterCatalog(items, readFilter(query), 'pt-BR', now));

describe('biblioteca', () => {
  test('sem filtro, vem do atualizado há menos tempo', () => {
    expect(filtered({})).toEqual(['Água-viva', 'Carta ao mar', 'O carteiro da chuva', 'Barco']);
  });
  test('Só os favoritos', () => {
    expect(filtered({ mostrar: 'favorites' })).toEqual(['Barco']);
  });
  test('Só Japanese, por nome', () => {
    expect(filtered({ idioma: 'ja', ordem: 'title' })).toEqual(['Barco', 'O carteiro da chuva']);
  });
  test('English, por nome, com acento no lugar certo', () => {
    expect(filtered({ idioma: 'en', ordem: 'title' })).toEqual(['Água-viva', 'Carta ao mar']);
  });
  test('lidos há pouco são os dos últimos 30 dias', () => {
    expect(filtered({ mostrar: 'recent' })).toEqual(['Água-viva']);
  });
  test('mais capítulos primeiro, e empate por nome', () => {
    expect(filtered({ ordem: 'chapters' })).toEqual(['O carteiro da chuva', 'Água-viva', 'Barco', 'Carta ao mar']);
  });
  test('o endereço guarda só o que foi escolhido', () => {
    expect(filterQuery(readFilter({ mostrar: 'x', idioma: 'ja' }))).toEqual({ idioma: 'ja' });
  });
});

test('um mangá sem capítulo só sai com um filtro de idioma', () => {
  const empty = [item('Novo', { chapterCount: 0, firstChapter: null, languages: [] })];
  const shown = (idioma: string) => titles(filterCatalog(empty, readFilter({ idioma }), 'pt-BR', now));
  expect([shown('any'), shown('ja'), shown('en')]).toEqual([['Novo'], [], []]);
});

describe('busca', () => {
  const search = (text: string, limit = 8) => titles(searchCatalog(items, text, limit));
  test('acha por parte do nome, e os que começam com o texto vêm antes', () => {
    expect(search('car')).toEqual(['Carta ao mar', 'O carteiro da chuva']);
    expect(search('car', 1)).toEqual(['Carta ao mar']);
  });
  test('ignora acentos, maiúsculas e largura', () => {
    expect(search('AGUA')).toEqual(['Água-viva']);
    expect(search('ｃａｒｔａ')).toEqual(['Carta ao mar']);
  });
  test('acha pelo título em japonês, sem confundir カ com ガ', () => {
    expect(search('雨')).toEqual(['O carteiro da chuva']);
    expect(search('ガ')).toEqual(['Barco']);
    expect(search('カ')).toEqual([]);
  });
  test('texto vazio não acha nada', () => {
    expect(search('  ')).toEqual([]);
  });
});
