import 'server-only';
import { createWriteStream } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import type { ReadableStream as NodeStream } from 'node:stream/web';
import { and, eq } from 'drizzle-orm';
import { v7 as uuidv7 } from 'uuid';
import { getDb } from '@/db';
import { chapters, editions, pages, series } from '@/db/schema';
import { announceChapter } from '@/notices/server';
import { openUpload, putFile, readFile, removeFiles } from '@/storage';
import { checkImage, readPages, UploadError } from './archive';
import { ARCHIVE_MAX_BYTES, chapterState, type Genre, numberFromFileName, type PageLanguage } from './rules';

/** Pasta com as páginas de um capítulo em um idioma. */
export const editionFolder = (id: string) => `editions/${id}`;

export interface NewSeries {
  title: string;
  originalTitle: string | null;
  description: string | null;
  authors: string | null;
  genres: Genre[];
  mangadexId: string | null;
  cover: Buffer;
}

export async function createSeries({ cover, ...texts }: NewSeries) {
  const image = await checkImage(cover);
  const id = uuidv7();
  const coverKey = `covers/${id}.${image.extension}`;
  await putFile(coverKey, image.bytes, image.contentType);
  try {
    await getDb().insert(series).values({ id, ...texts, coverKey, coverType: image.contentType });
  } catch (error) {
    await removeFiles(coverKey);
    throw error;
  }
  return { id, title: texts.title };
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Cada administrador tem uma pasta, para um não usar o envio de outro. */
const uploadKey = (adminId: string, uploadId: string) => `uploads/${adminId}/${uploadId}`;

/** Prepara o envio direto de um arquivo grande. `url` é `null` se ele deve vir no corpo do pedido. */
export async function startUpload(adminId: string) {
  const id = uuidv7();
  const before = new Date(Date.now() - DAY_MS);
  return { id, url: await openUpload(uploadKey(adminId, id), { prefix: uploadKey(adminId, ''), before }) };
}

/** Transforma em capítulo um arquivo que já foi enviado direto, e apaga o arquivo no fim. */
export async function addUploadedChapter(chapter: NewChapter, uploadId: string) {
  const key = uploadKey(chapter.confirmedBy, uploadId);
  const file = await readFile(key);
  if (!file) throw new UploadError('badRequest');
  try {
    return await addChapter(chapter, file.body);
  } finally {
    // Uma recusa antes da leitura deixaria a conexão com o armazenamento aberta.
    await file.body.cancel().catch(() => {});
    await removeFiles(key).catch((error) => console.error('O arquivo enviado não foi apagado.', error));
  }
}

/** Grava o envio em um arquivo temporário, porque o índice de um ZIP fica no fim. */
async function receive(body: ReadableStream<Uint8Array>, file: string) {
  let size = 0;
  const limit = new Transform({
    transform(chunk: Buffer, _encoding, done) {
      size += chunk.length;
      done(size > ARCHIVE_MAX_BYTES ? new UploadError('tooLarge') : null, chunk);
    },
  });
  await pipeline(Readable.fromWeb(body as NodeStream), limit, createWriteStream(file));
}

export interface NewChapter {
  seriesId: string;
  number: number;
  title: string | null;
  language: PageLanguage;
  fileName: string;
  /** Troca as páginas se o capítulo já existir neste idioma. */
  replace: boolean;
  /** Administrador que declarou o direito de uso. */
  confirmedBy: string;
  /** Une em um aviso os capítulos enviados juntos. */
  batchId: string;
}

async function findEdition({ seriesId, number, language }: NewChapter) {
  const [found] = await getDb()
    .select({ id: editions.id })
    .from(editions)
    .innerJoin(chapters, eq(editions.chapterId, chapters.id))
    .where(
      and(eq(chapters.seriesId, seriesId), eq(chapters.number, number), eq(editions.language, language)),
    );
  return found;
}

/** Transforma um CBZ ou ZIP em um capítulo. O capítulo só aparece quando todas as páginas estão prontas. */
export async function addChapter(chapter: NewChapter, body: ReadableStream<Uint8Array>) {
  const db = getDb();
  const { seriesId, number, title, language } = chapter;
  const [owner] = await db.select({ id: series.id }).from(series).where(eq(series.id, seriesId));
  if (!owner) throw new UploadError('noSeries');
  if (!chapter.replace && (await findEdition(chapter))) throw new UploadError('exists');

  const editionId = uuidv7();
  const folder = await mkdtemp(path.join(tmpdir(), 'mangafuki-'));
  const rows: (typeof pages.$inferInsert)[] = [];
  let saved: { chapterId: string; languages: PageLanguage[]; replaced?: string };
  try {
    const file = path.join(folder, 'capitulo.zip');
    await receive(body, file);

    for await (const { bytes, extension, ...image } of readPages(file)) {
      const position = rows.length + 1;
      const storageKey = `${editionFolder(editionId)}/${position}.${extension}`;
      await putFile(storageKey, bytes, image.contentType);
      rows.push({ id: uuidv7(), editionId, position, storageKey, ...image });
    }

    saved = await db.transaction(async (tx) => {
      // O mangá pode ter sido excluído durante o envio. A exclusão trava as linhas nesta mesma ordem.
      const [alive] = await tx
        .select({ id: series.id })
        .from(series)
        .where(eq(series.id, seriesId))
        .for('no key update');
      if (!alive) throw new UploadError('noSeries');
      const [row] = await tx
        .insert(chapters)
        .values({ id: uuidv7(), seriesId, number, title })
        .onConflictDoUpdate({
          target: [chapters.seriesId, chapters.number],
          // Repete o número para o banco devolver e travar a linha. Um título vazio não apaga o atual.
          set: { number, ...(title && { title }) },
        })
        .returning({ id: chapters.id });
      if (!row) throw new Error('O capítulo não foi gravado.');
      const current = await tx.select().from(editions).where(eq(editions.chapterId, row.id));
      const old = current.find((edition) => edition.language === language);
      if (old) {
        if (!chapter.replace) throw new UploadError('exists');
        await tx.delete(editions).where(eq(editions.id, old.id));
      }
      await tx.insert(editions).values({
        id: editionId,
        chapterId: row.id,
        language,
        rightsConfirmedBy: chapter.confirmedBy,
        numberCorrected: numberFromFileName(chapter.fileName) !== number,
      });
      await tx.insert(pages).values(rows);
      await tx.update(series).set({ updatedAt: new Date() }).where(eq(series.id, seriesId));
      // A versão em outro idioma de um capítulo que já existia não gera outro aviso.
      if (current.length === 0) {
        const { batchId, confirmedBy: addedBy } = chapter;
        await announceChapter(tx, { seriesId, chapterId: row.id, batchId, addedBy });
      }
      return {
        chapterId: row.id,
        languages: [...new Set([...current.map((edition) => edition.language), language])],
        replaced: old?.id,
      };
    });
  } catch (error) {
    await removeFiles(editionFolder(editionId));
    throw error;
  } finally {
    await rm(folder, { recursive: true, force: true });
  }

  // As páginas novas já valem. Se as antigas não saírem do disco, o envio continua certo.
  if (saved.replaced) {
    await removeFiles(editionFolder(saved.replaced)).catch((error) =>
      console.error('As páginas antigas não foram apagadas.', error),
    );
  }
  return { id: saved.chapterId, state: chapterState(saved.languages), pages: rows.map((page) => page.id) };
}
