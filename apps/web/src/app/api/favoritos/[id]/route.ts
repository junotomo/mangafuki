import { reply } from '@/api';
import { getViewer } from '@/catalog/access';
import { setFavorite } from '@/favorites/server';

type Context = RouteContext<'/api/favoritos/[id]'>;

async function change(request: Request, { params }: Context, favorite: boolean) {
  const viewer = await getViewer(request.headers);
  if (!viewer) return reply({ problem: 'signIn' }, 401);
  const { id } = await params;
  return (await setFavorite(viewer, id, favorite)) ? reply({ favorite }) : reply({ problem: 'missing' }, 404);
}

export const PUT = (request: Request, context: Context) => change(request, context, true);
export const DELETE = (request: Request, context: Context) => change(request, context, false);
