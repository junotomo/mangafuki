import { expect, test } from 'vitest';
import { isCoverFile, readReferences } from './references';

const id = '0f3b1c1e-1111-4222-8333-444455556666';
const work = {
  id,
  type: 'manga',
  attributes: {
    title: { en: 'The Rain Courier' },
    altTitles: [{ ko: '비' }, { ja: '雨の配達人' }],
    description: {
      en: 'In English.',
      'pt-br': 'Um **carteiro** e a [chuva](https://exemplo.test).\n\n***Fim.***\n\n---\n**Links:**\n- [Outro](https://exemplo.test)',
    },
    publicationDemographic: 'seinen',
    year: 2009,
    tags: ['Slice of Life', "Girls' Love", 'Sci-Fi', 'Cooking'].map((en) => ({ attributes: { name: { en } } })),
  },
  relationships: [
    { type: 'author', attributes: { name: 'Mika Sato' } },
    { type: 'artist', attributes: { name: 'Mika Sato' } },
    { type: 'artist', attributes: { name: 'ONE' } },
    { type: 'cover_art', attributes: { fileName: 'capa-1.jpg' } },
  ],
};

test('lê os dados de uma obra', () => {
  expect(readReferences({ data: [work] })).toEqual([
    {
      id,
      title: 'The Rain Courier',
      originalTitle: '雨の配達人',
      authors: 'Mika Sato, ONE',
      description: 'Um carteiro e a chuva.\n\nFim.',
      genres: ['slice-of-life', 'girls-love', 'sci-fi', 'seinen'],
      year: 2009,
      coverFile: 'capa-1.jpg',
    },
  ]);
});

test('aceita campos vazios e deixa de fora obras sem título ou sem identificação', () => {
  // Uma obra sem sinopse vem com uma lista vazia no lugar do objeto.
  const bare = { id, attributes: { title: { 'ja-ro': 'Só o nome' }, description: [], publicationDemographic: null } };
  const data = [bare, { ...work, id: '../7' }, { id, attributes: {} }, null];
  expect(readReferences({ data })).toEqual([
    {
      id,
      title: 'Só o nome',
      originalTitle: '',
      authors: '',
      description: '',
      genres: [],
      year: null,
      coverFile: null,
    },
  ]);
  for (const body of [null, 'erro', { result: 'error' }, { data: {} }]) expect(readReferences(body)).toBeNull();
});

test('só aceita um nome de arquivo simples para a capa', () => {
  expect(isCoverFile('0f3b1c1e-1111.png')).toBe(true);
  for (const name of ['../a.jpg', 'a/b.jpg', 'a.svg', 'a.jpg?x', '', null]) expect(isCoverFile(name)).toBe(false);
});
