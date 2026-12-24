import { sendImage } from '@/catalog/http';
import { findPageFile } from '@/catalog/queries';

export async function GET(request: Request, { params }: RouteContext<'/api/paginas/[id]'>) {
  return sendImage(request, (await params).id, findPageFile);
}
