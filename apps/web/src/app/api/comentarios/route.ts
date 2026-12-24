import { answer, signedIn } from '@/comments/http';
import { addComment, CommentError, listComments, type Place } from '@/comments/server';

function placeOf(series: unknown, number: unknown): Place {
  const valid = number === null || (typeof number === 'number' && Number.isFinite(number));
  if (typeof series !== 'string' || !valid) throw new CommentError('missing');
  return { seriesId: series, number: number as number | null };
}

export function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const number = query.get('capitulo');
  return answer(request, 200, (viewer) =>
    listComments(
      viewer,
      placeOf(query.get('manga'), number === null ? null : Number(number)),
      query.get('antes'),
    ),
  );
}

export function POST(request: Request) {
  return answer(request, 201, async (viewer) => {
    const author = signedIn(viewer);
    const body = ((await request.json().catch(() => null)) ?? {}) as Record<string, unknown>;
    const place = placeOf(body.series, body.number ?? null);
    const text = typeof body.text === 'string' ? body.text : '';
    return addComment(author, place, { text, spoiler: body.spoiler === true });
  });
}
