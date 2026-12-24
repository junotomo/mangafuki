import 'server-only';
import { getViewer, type Viewer } from '@/catalog/access';
import type { CommentProblem } from './rules';
import { CommentError } from './server';

const statuses: Record<CommentProblem, number> = {
  signIn: 401,
  empty: 400,
  tooLong: 400,
  tooMany: 429,
  missing: 404,
  forbidden: 403,
};

const headers = { 'Cache-Control': 'no-store' };

/** Responde com o resultado da ação, ou com o motivo da recusa. */
export async function answer(request: Request, status: number, action: (viewer: Viewer) => Promise<unknown>) {
  try {
    const result = await action(await getViewer(request.headers));
    return Response.json(result ?? null, { status, headers });
  } catch (error) {
    if (!(error instanceof CommentError)) throw error;
    const { problem } = error;
    return Response.json({ problem }, { status: statuses[problem], headers });
  }
}

/** Só quem tem conta escreve, apaga e denuncia. */
export function signedIn(viewer: Viewer): NonNullable<Viewer> {
  if (!viewer) throw new CommentError('signIn');
  return viewer;
}
