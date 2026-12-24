import { asAdmin } from '@/catalog/http';
import { readReferences } from '@/catalog/references';
import { TITLE_MAX } from '@/catalog/rules';

const LIMIT = 10;
const DAY_S = 24 * 60 * 60;

/** Procura na Jikan, uma API não oficial do MyAnimeList. Devolve `null` se ela não responder. */
async function searchJikan(text: string) {
  const base = process.env.JIKAN_URL || 'https://api.jikan.moe/v4';
  const params = new URLSearchParams({ q: text, limit: String(LIMIT), sfw: 'true' });
  try {
    const response = await fetch(`${base}/manga?${params}`, {
      signal: AbortSignal.timeout(8000),
      // A Jikan também guarda cada resposta por um dia, e aceita 60 pedidos por minuto.
      next: { revalidate: DAY_S },
    });
    if (!response.ok) throw new Error(`A Jikan respondeu ${response.status}.`);
    return readReferences(await response.json());
  } catch (error) {
    console.error('A busca na Jikan falhou.', error);
    return null;
  }
}

export async function GET(request: Request) {
  const text = (new URL(request.url).searchParams.get('q') ?? '').trim().slice(0, TITLE_MAX);
  return asAdmin(request, async () => (text ? searchJikan(text) : []), 200);
}
