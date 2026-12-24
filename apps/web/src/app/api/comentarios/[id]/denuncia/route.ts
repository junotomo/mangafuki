import { answer, signedIn } from '@/comments/http';
import { reportComment } from '@/comments/server';

export async function POST(request: Request, { params }: RouteContext<'/api/comentarios/[id]/denuncia'>) {
  const { id } = await params;
  return answer(request, 200, (viewer) => reportComment(signedIn(viewer), id));
}
