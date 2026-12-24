import { validate, v7 as uuidv7 } from 'uuid';
import { UploadError } from '@/catalog/archive';
import { asAdmin } from '@/catalog/http';
import { isPageLanguage, readChapterNumber, TITLE_MAX } from '@/catalog/rules';
import { addChapter, addUploadedChapter } from '@/catalog/upload';

/** Recebe os dados do capítulo no endereço e um CBZ ou ZIP no corpo, ou o número de um envio direto. */
export async function POST(request: Request) {
  return asAdmin(request, async (adminId) => {
    const params = new URL(request.url).searchParams;
    const seriesId = params.get('series');
    const number = readChapterNumber(params.get('number') ?? '');
    const title = params.get('title')?.trim() || null;
    const language = params.get('language');
    const uploadId = params.get('upload');
    const batchId = params.get('batch') ?? uuidv7();
    if (params.get('rights') !== 'yes') throw new UploadError('noRights');
    if (
      !validate(seriesId) ||
      !seriesId ||
      number === null ||
      (title?.length ?? 0) > TITLE_MAX ||
      !isPageLanguage(language) ||
      !validate(batchId) ||
      (uploadId === null ? !request.body : !validate(uploadId))
    ) {
      throw new UploadError('badRequest');
    }
    const chapter = {
      seriesId,
      number,
      title,
      language,
      fileName: params.get('file') ?? '',
      replace: params.get('replace') === 'yes',
      confirmedBy: adminId,
      batchId,
    };
    return uploadId === null
      ? addChapter(chapter, request.body as ReadableStream<Uint8Array>)
      : addUploadedChapter(chapter, uploadId);
  });
}
