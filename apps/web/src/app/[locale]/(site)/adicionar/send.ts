import { COVER_MAX_BYTES, type PageLanguage, type UploadProblem } from '@/catalog/rules';

/** O que deu errado em um envio. `failed` é uma falha que uma nova tentativa pode resolver. */
export type Problem = UploadProblem | 'failed';

export class SendError extends Error {
  constructor(readonly problem: Problem) {
    super(problem);
  }
}

const problemOf = (body: unknown): Problem =>
  (body as { problem?: UploadProblem } | null)?.problem ?? 'failed';

export async function sendSeries(form: FormData): Promise<{ id: string; title: string }> {
  const cover = form.get('cover');
  if (cover instanceof File && cover.size > COVER_MAX_BYTES) throw new SendError('tooLarge');
  const response = await fetch('/api/mangas', { method: 'POST', body: form }).catch(() => null);
  if (!response?.ok) throw new SendError(problemOf(await response?.json().catch(() => null)));
  return response.json();
}

export interface ChapterToSend {
  file: File;
  series: string;
  number: number;
  title: string;
  language: PageLanguage;
  replace: boolean;
  /** O mesmo em todos os capítulos enviados juntos. */
  batch: string;
}

type Progress = (percent: number) => void;

/** Envia o arquivo. Usa XMLHttpRequest porque o `fetch` não informa o andamento do envio. */
function transfer(method: 'POST' | 'PUT', url: string, file: File, onProgress: Progress): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open(method, url);
    request.responseType = method === 'POST' ? 'json' : 'text';
    request.upload.onprogress = ({ loaded, total }) => onProgress(Math.floor((loaded / total) * 100));
    request.onerror = () => reject(new SendError('failed'));
    request.onload = () => {
      if (request.status >= 200 && request.status < 300) resolve();
      else reject(new SendError(method === 'POST' ? problemOf(request.response) : 'failed'));
    };
    request.send(file);
  });
}

async function post<T>(url: string): Promise<T> {
  const response = await fetch(url, { method: 'POST' }).catch(() => null);
  if (!response?.ok) throw new SendError(problemOf(await response?.json().catch(() => null)));
  return response.json();
}

/** Envia um capítulo. O arquivo vai direto para o armazenamento, quando ele aceita. */
export async function sendChapter(chapter: ChapterToSend, onProgress: Progress): Promise<void> {
  const params = new URLSearchParams({
    series: chapter.series,
    number: String(chapter.number),
    title: chapter.title,
    language: chapter.language,
    batch: chapter.batch,
    file: chapter.file.name,
    // O formulário só envia depois que o administrador marca a declaração.
    rights: 'yes',
    ...(chapter.replace && { replace: 'yes' }),
  });
  const { id, url } = await post<{ id: string; url: string | null }>('/api/capitulos/envio');
  if (!url) return transfer('POST', `/api/capitulos?${params}`, chapter.file, onProgress);
  await transfer('PUT', url, chapter.file, onProgress);
  params.set('upload', id);
  await post(`/api/capitulos?${params}`);
}
