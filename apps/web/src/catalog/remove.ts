import 'server-only';
import { and, eq, inArray } from 'drizzle-orm';
import { validate } from 'uuid';
import { getDb } from '@/db';
import { chapters, editions, series } from '@/db/schema';
import { removeFiles } from '@/storage';
import { editionFolder } from './upload';

/** Sem o registro, nenhuma imagem abre. Um arquivo que não saiu do disco fica no registro do servidor. */
async function discard(keys: string[]) {
  const results = await Promise.allSettled(keys.map(removeFiles));
  results.forEach((result, index) => {
    if (result.status === 'rejected') console.error('Imagens não apagadas:', keys[index], result.reason);
  });
}

/** Exclui um capítulo em todos os idiomas. Devolve `false` se ele não existe. */
export async function removeChapter(seriesId: string, number: number) {
  if (!validate(seriesId)) return false;
  const folders = await getDb().transaction(async (tx) => {
    // Espera um envio deste capítulo que esteja terminando.
    const [chapter] = await tx
      .select({ id: chapters.id })
      .from(chapters)
      .where(and(eq(chapters.seriesId, seriesId), eq(chapters.number, number)))
      .for('update');
    if (!chapter) return null;
    const removed = await tx
      .delete(editions)
      .where(eq(editions.chapterId, chapter.id))
      .returning({ id: editions.id });
    await tx.delete(chapters).where(eq(chapters.id, chapter.id));
    return removed.map(({ id }) => editionFolder(id));
  });
  if (!folders) return false;
  await discard(folders);
  return true;
}

/** Exclui um mangá com os capítulos, a capa, os comentários e os favoritos. */
export async function removeSeries(id: string) {
  if (!validate(id)) return false;
  const keys = await getDb().transaction(async (tx) => {
    // Nenhum capítulo novo entra enquanto o mangá sai.
    const [found] = await tx
      .select({ coverKey: series.coverKey })
      .from(series)
      .where(eq(series.id, id))
      .for('update');
    if (!found) return null;
    const removed = await tx
      .delete(editions)
      .where(inArray(editions.chapterId, tx.select({ id: chapters.id }).from(chapters).where(eq(chapters.seriesId, id))))
      .returning({ id: editions.id });
    await tx.delete(series).where(eq(series.id, id));
    return [found.coverKey, ...removed.map((edition) => editionFolder(edition.id))];
  });
  if (!keys) return false;
  await discard(keys);
  return true;
}
