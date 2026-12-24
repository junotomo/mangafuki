import { answer, signedIn } from '@/comments/http';
import { dismissReports } from '@/comments/reports';
import { reportComment } from '@/comments/server';

type Context = RouteContext<'/api/comentarios/[id]/denuncia'>;

export async function POST(request: Request, { params }: Context) {
  const { id } = await params;
  return answer(request, 200, (viewer) => reportComment(signedIn(viewer), id));
}

/** O administrador mantém o comentário e resolve as denúncias. */
export async function DELETE(request: Request, { params }: Context) {
  const { id } = await params;
  return answer(request, 200, (viewer) => dismissReports(signedIn(viewer), id));
}
