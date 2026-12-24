/** Registra quanto a primeira página demorou. Não recebe a obra nem a pessoa. */
export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null);
  const ms = (body as { firstPageMs?: unknown } | null)?.firstPageMs;
  if (!Number.isInteger(ms) || Number(ms) < 0 || Number(ms) > 600_000) {
    return new Response(null, { status: 400 });
  }
  console.info(JSON.stringify({ measure: 'first_page', ms, at: new Date().toISOString() }));
  return new Response(null, { status: 204 });
}
