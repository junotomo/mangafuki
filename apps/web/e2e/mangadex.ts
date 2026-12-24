// Responde no lugar do MangaDex durante os testes, com uma obra inventada.
import { createServer } from 'node:http';
import sharp from 'sharp';

const cover = await sharp({ create: { width: 512, height: 720, channels: 3, background: '#a4dded' } })
  .jpeg()
  .toBuffer();
const related = (type: string, attributes: Record<string, string>) => ({ type, attributes });
const work = (id: string, title: string, fileName: string) => ({
  id,
  type: 'manga',
  attributes: {
    title: { en: title },
    altTitles: [{ ja: '雨の配達人' }],
    // No limite do formulário, com quebras de linha.
    description: { en: `A courier walks through the rain.\n\n${'chuva '.repeat(400)}` },
    publicationDemographic: 'seinen',
    year: 2009,
    tags: ['Drama', 'Slice of Life'].map((en) => ({ attributes: { name: { en } } })),
  },
  relationships: [related('author', { name: 'Mika Sato' }), related('cover_art', { fileName })],
});
const works = [
  work('0f3b1c1e-1111-4222-8333-444455556666', 'The Rain Courier', 'capa.jpg'),
  work('0f3b1c1e-1111-4222-8333-444455557777', 'The Lost Cover', 'sumiu.jpg'),
];

createServer((request, response) => {
  const { pathname, searchParams } = new URL(request.url ?? '/', 'http://localhost');
  if (pathname.startsWith('/covers/')) {
    const found = pathname.endsWith('/capa.jpg.512.jpg');
    response.writeHead(found ? 200 : 404, { 'content-type': 'image/jpeg' });
    response.end(found ? cover : undefined);
    return;
  }
  const title = searchParams.get('title');
  response.writeHead(title === 'fora do ar' ? 503 : 200, { 'content-type': 'application/json' });
  response.end(JSON.stringify({ data: title === 'nada' ? [] : works }));
}).listen(Number(process.argv[2]));
