import 'server-only';
import { and, count, desc, eq, gt, isNull, lt, type SQL } from 'drizzle-orm';
import { v7 as uuidv7, validate } from 'uuid';
import { canManage, canRead, type Viewer } from '@/catalog/access';
import { getDb } from '@/db';
import { chapters, commentReports, comments, series, users } from '@/db/schema';
import {
  COMMENTS_PER_MINUTE,
  COMMENTS_PER_PAGE,
  cleanText,
  type CommentItem,
  type CommentPage,
  type CommentProblem,
  textProblem,
} from './rules';

/** Ação recusada por um motivo que a pessoa pode entender. */
export class CommentError extends Error {
  constructor(readonly problem: CommentProblem) {
    super(problem);
  }
}

/** Onde o comentário fica: no mangá inteiro ou em um capítulo. */
export interface Place {
  seriesId: string;
  number: number | null;
}

async function findPlace(viewer: Viewer, { seriesId, number }: Place) {
  if (!canRead(viewer) || !validate(seriesId)) throw new CommentError('missing');
  const db = getDb();
  if (number === null) {
    const [found] = await db.select({ id: series.id }).from(series).where(eq(series.id, seriesId));
    if (!found) throw new CommentError('missing');
    return { seriesId, chapterId: null };
  }
  const [chapter] = await db
    .select({ id: chapters.id })
    .from(chapters)
    .where(and(eq(chapters.seriesId, seriesId), eq(chapters.number, number)));
  if (!chapter) throw new CommentError('missing');
  return { seriesId, chapterId: chapter.id };
}

type Row = Pick<typeof comments.$inferSelect, 'id' | 'authorId' | 'text' | 'spoiler' | 'createdAt'>;

const toItem = (viewer: Viewer, row: Row, author: string, reported: boolean): CommentItem => ({
  id: row.id,
  author,
  text: row.text,
  spoiler: row.spoiler,
  createdAt: row.createdAt.toISOString(),
  canDelete: viewer?.id === row.authorId || canManage(viewer),
  canReport: viewer !== null && viewer.id !== row.authorId,
  reported,
});

/** Comentários do mais novo para o mais antigo. `before` é o último que já está na tela. */
export async function listComments(viewer: Viewer, place: Place, before: string | null): Promise<CommentPage> {
  const { seriesId, chapterId } = await findPlace(viewer, place);
  const db = getDb();
  const here = and(
    eq(comments.seriesId, seriesId),
    chapterId ? eq(comments.chapterId, chapterId) : isNull(comments.chapterId),
    isNull(comments.deletedAt),
  ) as SQL;
  const older = before && validate(before) ? lt(comments.id, before) : undefined;
  const [[total], rows] = await Promise.all([
    db.select({ count: count() }).from(comments).where(here),
    db
      .select({ comment: comments, author: users.name, reportedBy: commentReports.reporterId })
      .from(comments)
      .innerJoin(users, eq(comments.authorId, users.id))
      .leftJoin(
        commentReports,
        and(
          eq(commentReports.commentId, comments.id),
          viewer ? eq(commentReports.reporterId, viewer.id) : isNull(commentReports.reporterId),
        ),
      )
      .where(and(here, older))
      // O UUIDv7 começa pela hora, então a ordem do id é a ordem de envio.
      .orderBy(desc(comments.id))
      .limit(COMMENTS_PER_PAGE + 1),
  ]);
  return {
    count: total?.count ?? 0,
    items: rows
      .slice(0, COMMENTS_PER_PAGE)
      .map(({ comment, author, reportedBy }) => toItem(viewer, comment, author, reportedBy !== null)),
    more: rows.length > COMMENTS_PER_PAGE,
  };
}

export async function addComment(
  viewer: NonNullable<Viewer>,
  place: Place,
  { text, spoiler }: { text: string; spoiler: boolean },
): Promise<CommentItem> {
  const clean = cleanText(text);
  const problem = textProblem(clean);
  if (problem) throw new CommentError(problem);
  const target = await findPlace(viewer, place);
  return getDb().transaction(async (tx) => {
    // Trava a pessoa, para vários envios ao mesmo tempo não passarem juntos do limite.
    const [author] = await tx
      .select({ name: users.name })
      .from(users)
      .where(eq(users.id, viewer.id))
      .for('update');
    if (!author) throw new CommentError('signIn');
    const [recent] = await tx
      .select({ count: count() })
      .from(comments)
      .where(and(eq(comments.authorId, viewer.id), gt(comments.createdAt, new Date(Date.now() - 60_000))));
    if ((recent?.count ?? 0) >= COMMENTS_PER_MINUTE) throw new CommentError('tooMany');
    const [saved] = await tx
      .insert(comments)
      .values({ id: uuidv7(), ...target, authorId: viewer.id, text: clean, spoiler, createdAt: new Date() })
      .returning();
    if (!saved) throw new Error('O comentário não foi gravado.');
    return toItem(viewer, saved, author.name, false);
  });
}

async function findComment(viewer: Viewer, id: string) {
  const [found] =
    canRead(viewer) && validate(id)
      ? await getDb()
          .select({ authorId: comments.authorId })
          .from(comments)
          .where(and(eq(comments.id, id), isNull(comments.deletedAt)))
      : [];
  if (!found) throw new CommentError('missing');
  return found;
}

/** O autor apaga o que escreveu. O administrador apaga qualquer um. */
export async function deleteComment(viewer: NonNullable<Viewer>, id: string) {
  const { authorId } = await findComment(viewer, id);
  if (authorId !== viewer.id && !canManage(viewer)) throw new CommentError('forbidden');
  await getDb().update(comments).set({ text: '', deletedAt: new Date() }).where(eq(comments.id, id));
}

/** Guarda a denúncia para o administrador analisar. Repetir não cria outra. */
export async function reportComment(viewer: NonNullable<Viewer>, id: string) {
  const { authorId } = await findComment(viewer, id);
  if (authorId === viewer.id) throw new CommentError('forbidden');
  await getDb().insert(commentReports).values({ commentId: id, reporterId: viewer.id }).onConflictDoNothing();
}
