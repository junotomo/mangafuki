import { cookies } from 'next/headers';
import { v4 as uuidv4, validate } from 'uuid';
import { getViewer } from '@/catalog/access';
import { claimVisits, saveVisit } from '@/reading/popularity';
import { saveReading } from '@/reading/server';

/** Número aleatório que evita contar o mesmo visitante duas vezes no Top 10. Vale um ano. */
const VISITOR_COOKIE = 'mf-visitante';
const YEAR = 365 * 24 * 60 * 60;

const statuses = { saved: 201, visitor: 204, missing: 404 };

/** O leitor avisa que abriu um capítulo. O capítulo só fica guardado para quem tem conta. */
export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null);
  const { series, number } = (body ?? {}) as { series?: unknown; number?: unknown };
  if (typeof series !== 'string' || typeof number !== 'number' || !Number.isFinite(number)) {
    return new Response(null, { status: 400 });
  }
  const viewer = await getViewer(request.headers);
  const result = await saveReading(viewer, series, number);
  if (result !== 'missing') {
    const jar = await cookies();
    const known = jar.get(VISITOR_COOKIE)?.value;
    let visitor = known && validate(known) ? known : null;
    if (viewer) {
      if (visitor) await claimVisits(viewer, visitor);
      if (known) jar.delete(VISITOR_COOKIE);
    } else if (!visitor) {
      visitor = uuidv4();
      const secure = new URL(process.env.BETTER_AUTH_URL ?? request.url).protocol === 'https:';
      jar.set(VISITOR_COOKIE, visitor, { httpOnly: true, sameSite: 'lax', secure, path: '/', maxAge: YEAR });
    }
    await saveVisit(viewer, visitor, series);
  }
  return new Response(null, { status: statuses[result] });
}
