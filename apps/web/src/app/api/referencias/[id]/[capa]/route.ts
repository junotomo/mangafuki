import { canManage, getViewer } from '@/catalog/access';
import { fetchCover } from '@/catalog/mangadex';
import { isCoverFile, isReferenceId } from '@/catalog/references';

/** Mostra a capa ao administrador antes do envio. O MangaDex não deixa outro site carregar a imagem direto. */
export async function GET(request: Request, { params }: RouteContext<'/api/referencias/[id]/[capa]'>) {
  const { id, capa } = await params;
  const allowed = canManage(await getViewer(request.headers));
  const bytes = allowed && isReferenceId(id) && isCoverFile(capa) ? await fetchCover(id, capa) : null;
  if (!bytes) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(bytes), {
    headers: {
      'Content-Type': 'image/jpeg',
      'Cache-Control': 'private, max-age=3600',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
