import { answer, signedIn } from '@/comments/http';
import { deleteComment } from '@/comments/server';

export async function DELETE(request: Request, { params }: RouteContext<'/api/comentarios/[id]'>) {
  const { id } = await params;
  return answer(request, 200, (viewer) => deleteComment(signedIn(viewer), id));
}
