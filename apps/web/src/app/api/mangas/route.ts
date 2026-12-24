import { UploadError } from '@/catalog/archive';
import { asAdmin } from '@/catalog/http';
import { COVER_MAX_BYTES, DESCRIPTION_MAX, isGenre, TITLE_MAX } from '@/catalog/rules';
import { createSeries } from '@/catalog/upload';

/** Cria um mangá com a capa. */
export async function POST(request: Request) {
  return asAdmin(request, async () => {
    // O formulário fica na memória, então o tamanho é conferido antes de ler.
    const size = Number(request.headers.get('content-length') ?? Number.POSITIVE_INFINITY);
    if (size > COVER_MAX_BYTES + 64 * 1024) throw new UploadError('tooLarge');
    const form = await request.formData().catch(() => {
      throw new UploadError('badRequest');
    });
    const text = (name: string) => String(form.get(name) ?? '').trim() || null;
    const title = text('title');
    const originalTitle = text('originalTitle');
    const description = text('description');
    const authors = text('authors');
    const genres = [...new Set(form.getAll('genres'))];
    const cover = form.get('cover');
    if (form.get('rights') !== 'yes') throw new UploadError('noRights');
    if (
      !title ||
      Math.max(title.length, originalTitle?.length ?? 0, authors?.length ?? 0) > TITLE_MAX ||
      (description?.length ?? 0) > DESCRIPTION_MAX ||
      !genres.every(isGenre) ||
      !(cover instanceof File)
    ) {
      throw new UploadError('badRequest');
    }
    return createSeries({
      title,
      originalTitle,
      description,
      authors,
      genres,
      cover: Buffer.from(await cover.arrayBuffer()),
    });
  });
}
