import 'server-only';
import { and, asc, count, countDistinct, desc, eq, isNull, max } from 'drizzle-orm';
import { validate } from 'uuid';
import { canManage, type Viewer } from '@/catalog/access';
import { getDb } from '@/db';
import { chapters, commentReports, comments, series, users } from '@/db/schema';
import { CommentError } from './server';

const REPORTED_MAX = 50;

/** Denúncias que o administrador ainda não resolveu. */
const open = () => and(isNull(commentReports.dismissedAt), isNull(comments.deletedAt));

/** Quantos comentários esperam o administrador. */
export async function countReported(viewer: Viewer) {
  if (!canManage(viewer)) return 0;
  const [found] = await getDb()
    .select({ total: countDistinct(comments.id) })
    .from(commentReports)
    .innerJoin(comments, eq(commentReports.commentId, comments.id))
    .where(open());
  return found?.total ?? 0;
}

/** Comentários denunciados, dos mais denunciados para os menos. Os que não cabem aparecem depois. */
export async function listReported(viewer: Viewer) {
  if (!canManage(viewer)) return [];
  const reports = count();
  return getDb()
    .select({
      id: comments.id,
      text: comments.text,
      spoiler: comments.spoiler,
      createdAt: comments.createdAt,
      author: users.name,
      seriesId: series.id,
      title: series.title,
      /** Vazio em um comentário sobre o mangá inteiro. */
      number: chapters.number,
      reports,
      lastReport: max(commentReports.createdAt),
    })
    .from(commentReports)
    .innerJoin(comments, eq(commentReports.commentId, comments.id))
    .innerJoin(users, eq(comments.authorId, users.id))
    .innerJoin(series, eq(comments.seriesId, series.id))
    .leftJoin(chapters, eq(comments.chapterId, chapters.id))
    .where(open())
    .groupBy(comments.id, users.id, series.id, chapters.id)
    .orderBy(desc(reports), asc(comments.id))
    .limit(REPORTED_MAX);
}

/** Mantém o comentário. Uma denúncia de outra pessoa, depois disso, traz ele de volta para a lista. */
export async function dismissReports(viewer: NonNullable<Viewer>, id: string) {
  if (!canManage(viewer)) throw new CommentError('forbidden');
  if (!validate(id)) throw new CommentError('missing');
  await getDb()
    .update(commentReports)
    .set({ dismissedAt: new Date() })
    .where(and(eq(commentReports.commentId, id), isNull(commentReports.dismissedAt)));
}
