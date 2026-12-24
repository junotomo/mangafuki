import { getViewer } from '@/catalog/access';
import { saveReading } from '@/reading/server';

const statuses = { saved: 201, visitor: 204, missing: 404 };

/** O leitor avisa que abriu um capítulo. Só fica guardado para quem tem conta. */
export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null);
  const { series, number } = (body ?? {}) as { series?: unknown; number?: unknown };
  if (typeof series !== 'string' || typeof number !== 'number' || !Number.isFinite(number)) {
    return new Response(null, { status: 400 });
  }
  const result = await saveReading(await getViewer(request.headers), series, number);
  return new Response(null, { status: statuses[result] });
}
