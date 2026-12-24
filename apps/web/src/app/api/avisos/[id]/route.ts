import { reply } from '@/api';
import { getViewer } from '@/catalog/access';
import { openNotice } from '@/notices/server';

/** Anota que a pessoa abriu o aviso. */
export async function POST(request: Request, { params }: RouteContext<'/api/avisos/[id]'>) {
  const viewer = await getViewer(request.headers);
  if (!viewer) return reply(null, 401);
  return reply(null, (await openNotice(viewer, (await params).id)) ? 200 : 404);
}
