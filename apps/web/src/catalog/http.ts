import 'server-only';
import { validate } from 'uuid';
import { readFile } from '@/storage';
import { canManage, getViewer, type Viewer } from './access';
import { UploadError } from './archive';
import type { UploadProblem } from './rules';

const refused = (problem: UploadProblem, status: number) => Response.json({ problem }, { status });

const statuses: Partial<Record<UploadProblem, number>> = {
  noRights: 403,
  noSeries: 404,
  exists: 409,
  tooLarge: 413,
};

/** Roda uma ação só do administrador e traduz os envios recusados em respostas. */
export async function asAdmin(
  request: Request,
  action: (adminId: string) => Promise<unknown>,
  status = 201,
) {
  const viewer = await getViewer(request.headers);
  if (!canManage(viewer)) return refused('forbidden', viewer ? 403 : 401);
  try {
    return Response.json(await action(viewer.id), { status });
  } catch (error) {
    if (!(error instanceof UploadError)) throw error;
    return refused(error.problem, statuses[error.problem] ?? 400);
  }
}

/** Exclui, se quem pede é o administrador. */
export const removeAsAdmin = (request: Request, remove: () => Promise<boolean>) =>
  asAdmin(
    request,
    async () => {
      if (!(await remove())) throw new UploadError('noSeries');
      return null;
    },
    200,
  );

type FindFile = (id: string, viewer: Viewer) => Promise<{ key: string; contentType: string } | null>;

/** Entrega uma imagem depois de aplicar a regra de acesso. */
export async function sendImage(request: Request, id: string, find: FindFile) {
  const found = validate(id) ? await find(id, await getViewer(request.headers)) : null;
  const file = found && (await readFile(found.key));
  if (!file) return new Response(null, { status: 404 });
  return new Response(file.body, {
    headers: {
      'Content-Type': found.contentType,
      'Content-Length': String(file.size),
      // O catálogo é aberto a todos, então a hospedagem também pode guardar uma cópia por uma hora.
      // Se `canRead` passar a separar pessoas, isto precisa voltar a ser `private`.
      'Cache-Control': 'public, max-age=3600, s-maxage=3600',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
