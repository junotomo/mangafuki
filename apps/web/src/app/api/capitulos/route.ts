import { validate, v7 as uuidv7 } from 'uuid';
import { UploadError } from '@/catalog/archive';
import { asAdmin } from '@/catalog/http';
import { isPageLanguage, readChapterNumber, TITLE_MAX } from '@/catalog/rules';
import { addChapter } from '@/catalog/upload';

/** Recebe um CBZ ou ZIP no corpo do pedido e os dados do capítulo no endereço. */
export async function POST(request: Request) {
  return asAdmin(request, async (adminId) => {
    const params = new URL(request.url).searchParams;
    const seriesId = params.get('series');
    const number = readChapterNumber(params.get('number') ?? '');
    const title = params.get('title')?.trim() || null;
    const language = params.get('language');
    const batchId = params.get('batch') ?? uuidv7();
    if (params.get('rights') !== 'yes') throw new UploadError('noRights');
    if (
      !validate(seriesId) ||
      !seriesId ||
      number === null ||
      (title?.length ?? 0) > TITLE_MAX ||
      !isPageLanguage(language) ||
      !validate(batchId) ||
      !request.body
    ) {
      throw new UploadError('badRequest');
    }
    return addChapter(
      {
        seriesId,
        number,
        title,
        language,
        fileName: params.get('file') ?? '',
        replace: params.get('replace') === 'yes',
        confirmedBy: adminId,
        batchId,
      },
      request.body,
    );
  });
}
