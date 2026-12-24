import { expect, test } from 'vitest';
import { readReferences } from './references';

const work = {
  mal_id: 7,
  url: 'https://myanimelist.net/manga/7/Obra',
  type: 'Manga',
  titles: [
    { type: 'Default', title: 'Ame no Haitatsunin' },
    { type: 'Synonym', title: 'Outro nome' },
    { type: 'Japanese', title: '雨の配達人' },
    { type: 'English', title: 'The Rain Courier' },
  ],
  authors: [{ name: 'Sato, Mika' }, { name: 'ONE' }],
  genres: [{ name: 'Slice of Life' }, { name: 'Sci-Fi' }, { name: 'Gênero novo' }],
  demographics: [{ name: 'Seinen' }],
  published: { from: '2009-08-25T00:00:00+00:00' },
};

test('lê título, autores e gêneros de uma obra', () => {
  expect(readReferences({ data: [work] })).toEqual([
    {
      id: 7,
      title: 'The Rain Courier',
      originalTitle: '雨の配達人',
      authors: 'Mika Sato, ONE',
      genres: ['slice-of-life', 'sci-fi', 'seinen'],
      year: 2009,
      url: 'https://myanimelist.net/manga/7/Obra',
    },
  ]);
});

test('aceita campos vazios e deixa de fora romances e obras sem título', () => {
  const bare = { mal_id: 8, titles: [{ type: 'Default', title: 'Só o nome' }], published: null, authors: null };
  const data = [bare, { ...work, type: 'Light Novel' }, { mal_id: 9 }, null];
  expect(readReferences({ data })).toEqual([
    { id: 8, title: 'Só o nome', originalTitle: '', authors: '', genres: [], year: null, url: null },
  ]);
});

test('não aceita um endereço de outro site nem uma resposta de erro', () => {
  expect(readReferences({ data: [{ ...work, url: 'javascript:alert(1)' }] })?.[0]?.url).toBeNull();
  for (const body of [null, 'erro', { status: 500 }, { data: {} }]) expect(readReferences(body)).toBeNull();
});
