// Responde no lugar da Jikan durante os testes, com uma obra inventada.
import { createServer } from 'node:http';

const work = {
  mal_id: 7,
  url: 'https://myanimelist.net/manga/7/Obra',
  type: 'Manga',
  titles: [
    { type: 'Default', title: 'Ame no Haitatsunin' },
    { type: 'Japanese', title: '雨の配達人' },
    { type: 'English', title: 'The Rain Courier' },
  ],
  authors: [{ name: 'Sato, Mika' }],
  genres: [{ name: 'Drama' }, { name: 'Slice of Life' }],
  demographics: [{ name: 'Seinen' }],
  published: { from: '2009-08-25T00:00:00+00:00' },
};

createServer((request, response) => {
  const query = new URL(request.url ?? '/', 'http://localhost').searchParams.get('q');
  response.writeHead(query === 'fora do ar' ? 503 : 200, { 'content-type': 'application/json' });
  response.end(JSON.stringify({ data: query === 'nada' ? [] : [work] }));
}).listen(Number(process.argv[2]));
