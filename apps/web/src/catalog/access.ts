import 'server-only';
import { getAuth } from '@/auth/server';

/** Quem está pedindo. `null` é uma pessoa sem conta aberta. */
export type Viewer = { id: string; role: string } | null;

export async function getViewer(headers: Headers): Promise<Viewer> {
  const session = await getAuth().api.getSession({ headers });
  return session && { id: session.user.id, role: session.user.role };
}

/** Só o administrador adiciona, troca e exclui mangás e capítulos. */
export const canManage = (viewer: Viewer): viewer is NonNullable<Viewer> => viewer?.role === 'admin';

/**
 * Decide quem pode ver o catálogo: mangás, capítulos, páginas e comentários.
 * O catálogo é um só, aberto a todos. Toda tela e toda imagem passam por aqui.
 */
export const canRead = (_viewer: Viewer) => true;
