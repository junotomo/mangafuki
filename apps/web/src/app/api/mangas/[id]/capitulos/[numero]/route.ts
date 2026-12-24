import { removeAsAdmin } from '@/catalog/http';
import { removeChapter } from '@/catalog/remove';
import { readChapterNumber } from '@/catalog/rules';

type Context = RouteContext<'/api/mangas/[id]/capitulos/[numero]'>;

export async function DELETE(request: Request, { params }: Context) {
  const { id, numero } = await params;
  const number = readChapterNumber(numero);
  return removeAsAdmin(request, async () => number !== null && removeChapter(id, number));
}
