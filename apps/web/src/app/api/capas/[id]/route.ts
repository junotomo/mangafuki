import { sendImage } from '@/catalog/http';
import { findCoverFile } from '@/catalog/queries';

export async function GET(request: Request, { params }: RouteContext<'/api/capas/[id]'>) {
  return sendImage(request, (await params).id, findCoverFile);
}
