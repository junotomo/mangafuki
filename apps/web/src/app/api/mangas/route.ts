import { UploadError } from '@/catalog/archive';
import { asAdmin } from '@/catalog/http';
import { fetchCover } from '@/catalog/mangadex';
import { isCoverFile, isReferenceId } from '@/catalog/references';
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
    // O navegador envia cada quebra de linha como dois caracteres, o que mudaria o tamanho do texto.
    const text = (name: string) =>
      String(form.get(name) ?? '').replaceAll('\r\n', '\n').trim() || null;
    const title = text('title');
    const originalTitle = text('originalTitle');
    const description = text('description');
    const authors = text('authors');
    const genres = [...new Set(form.getAll('genres'))];
    const mangadexId = text('mangadexId');
    const foundCover = text('mangadexCover');
    // Sem arquivo escolhido, o navegador manda um arquivo vazio.
    const file = form.get('cover');
    const chosen = file instanceof File && file.size > 0 ? file : null;
    if (form.get('rights') !== 'yes') throw new UploadError('noRights');
    if (
      !title ||
      Math.max(title.length, originalTitle?.length ?? 0, authors?.length ?? 0) > TITLE_MAX ||
      (description?.length ?? 0) > DESCRIPTION_MAX ||
      !genres.every(isGenre) ||
      (mangadexId !== null && !isReferenceId(mangadexId)) ||
      (!chosen && !(mangadexId && isCoverFile(foundCover)))
    ) {
      throw new UploadError('badRequest');
    }
    const cover = chosen
      ? Buffer.from(await chosen.arrayBuffer())
      : await fetchCover(String(mangadexId), String(foundCover));
    if (!cover) throw new UploadError('noCover');
    return createSeries({
      title,
      originalTitle,
      description,
      authors,
      genres,
      mangadexId,
      cover,
    });
  });
}
