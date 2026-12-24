import type { PageLanguage, UploadProblem } from '@/catalog/rules';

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

/** Envia um capítulo. Usa XMLHttpRequest porque o `fetch` não informa o andamento do envio. */
export function sendChapter(chapter: ChapterToSend, onProgress: (percent: number) => void): Promise<void> {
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
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open('POST', `/api/capitulos?${params}`);
    request.responseType = 'json';
    request.upload.onprogress = ({ loaded, total }) => onProgress(Math.floor((loaded / total) * 100));
    request.onerror = () => reject(new SendError('failed'));
    request.onload = () => {
      if (request.status === 201) resolve();
      else reject(new SendError(problemOf(request.response)));
    };
    request.send(chapter.file);
  });
}
