import { reply } from '@/api';
import { getViewer } from '@/catalog/access';
import { listNotices, markRead } from '@/notices/server';

export async function GET(request: Request) {
  const viewer = await getViewer(request.headers);
  return viewer ? reply(await listNotices(viewer)) : reply(null, 401);
}

/** Marca como lidos os avisos até a data em `until`. */
export async function PATCH(request: Request) {
  const viewer = await getViewer(request.headers);
  if (!viewer) return reply(null, 401);
  const body: unknown = await request.json().catch(() => null);
  const until = new Date(String((body as { until?: unknown } | null)?.until));
  if (Number.isNaN(until.getTime())) return reply(null, 400);
  await markRead(viewer, until);
  return reply(await listNotices(viewer));
}
