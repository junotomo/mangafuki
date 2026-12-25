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
  const json = (body: unknown) => {
    response.writeHead(200, { 'content-type': 'application/json' });
    response.end(JSON.stringify(body));
  };
  // Só a primeira obra tem nota e capítulos.
  const [first] = works;
  if (pathname === '/statistics/manga') {
    json({ statistics: { [String(first?.id)]: { rating: { average: 9.6, bayesian: 9.549 } } } });
    return;
  }
  if (pathname.endsWith('/aggregate')) {
    const chapters = { 1201: { chapter: '1201' }, 1202.5: { chapter: '1202.5' }, none: { chapter: 'none' } };
    json({ volumes: pathname.includes(String(first?.id)) ? { none: { chapters } } : [] });
    return;
  }
  if (pathname.endsWith('/feed')) {
    const attributes = { translatedLanguage: 'pt-br', readableAt: '2026-01-02T00:00:00+00:00' };
    json({
      data: [
        { attributes: { ...attributes, chapter: '1202.5', title: 'Chuva', externalUrl: 'https://mangaplus.shueisha.co.jp/viewer/1' } },
        { attributes: { ...attributes, chapter: '1201', title: 'Sol', externalUrl: null } },
      ],
    });
    return;
  }
  const one = works.find(({ id }) => pathname === `/manga/${id}`);
  if (one) {
    json({ data: { ...one, attributes: { ...one.attributes, links: { engtl: 'https://yenpress.com/chuva' } } } });
    return;
  }
  const title = searchParams.get('title');
  response.writeHead(title === 'fora do ar' ? 503 : 200, { 'content-type': 'application/json' });
  response.end(JSON.stringify({ data: title === 'nada' ? [] : works }));
}).listen(Number(process.argv[2]));
