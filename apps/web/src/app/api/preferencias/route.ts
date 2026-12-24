import { reply } from '@/api';
import { getAuth } from '@/auth/server';
import { parseChange } from '@/preferences/rules';
import { readPreferences, savePreferences } from '@/preferences/server';

async function userIdOf(request: Request) {
  const session = await getAuth().api.getSession({ headers: request.headers });
  return session?.user.id;
}

export async function GET(request: Request) {
  const userId = await userIdOf(request);
  return userId ? reply(await readPreferences(userId)) : reply(null, 401);
}

export async function PATCH(request: Request) {
  const userId = await userIdOf(request);
  if (!userId) return reply(null, 401);
  const change = parseChange(await request.json().catch(() => null));
  return change ? reply(await savePreferences(userId, change)) : reply(null, 400);
}
