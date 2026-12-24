/** Resposta em JSON que o navegador não guarda. */
export const reply = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
