import { getViewer } from '@/catalog/access';
import { searchCatalog } from '@/catalog/library';
import { listCatalog } from '@/catalog/queries';
import { TITLE_MAX } from '@/catalog/rules';

const LIMIT = 8;

export async function GET(request: Request) {
  const text = (new URL(request.url).searchParams.get('q') ?? '').slice(0, TITLE_MAX);
  const found = searchCatalog(await listCatalog(await getViewer(request.headers)), text, LIMIT);
  const hits = found.map(({ id, title, originalTitle, firstChapter, last }) => ({
    id,
    title,
    originalTitle,
    number: last?.number ?? firstChapter,
  }));
  return Response.json(hits, { headers: { 'Cache-Control': 'no-store' } });
}
