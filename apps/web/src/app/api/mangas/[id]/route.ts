import { removeAsAdmin } from '@/catalog/http';
import { removeSeries } from '@/catalog/remove';

export async function DELETE(request: Request, { params }: RouteContext<'/api/mangas/[id]'>) {
  const { id } = await params;
  return removeAsAdmin(request, () => removeSeries(id));
}
