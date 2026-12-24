import { asAdmin } from '@/catalog/http';
import { searchReferences } from '@/catalog/mangadex';
import { TITLE_MAX } from '@/catalog/rules';

export async function GET(request: Request) {
  const text = (new URL(request.url).searchParams.get('q') ?? '').trim().slice(0, TITLE_MAX);
  return asAdmin(request, async () => (text ? searchReferences(text) : []), 200);
}
