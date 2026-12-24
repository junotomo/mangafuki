import 'server-only';
import sharp from 'sharp';
import { type Entry, open, type ZipFile } from 'yauzl';
import { IMAGE_MAX_BYTES, pageNames, PAGES_MAX, type UploadProblem } from './rules';

/** Envio recusado por um motivo que a pessoa pode resolver. */
export class UploadError extends Error {
  constructor(readonly problem: UploadProblem) {
    super(problem);
  }
}

const types = {
  jpeg: { extension: 'jpg', contentType: 'image/jpeg' },
  png: { extension: 'png', contentType: 'image/png' },
  webp: { extension: 'webp', contentType: 'image/webp' },
} as const;

export interface CheckedImage {
  bytes: Buffer;
  width: number;
  height: number;
  extension: string;
  contentType: string;
}

/** Confere pelo conteúdo, e não pelo nome, se é uma imagem aceita e inteira. */
export async function checkImage(bytes: Buffer): Promise<CheckedImage> {
  try {
    const image = sharp(bytes, { limitInputPixels: 100_000_000, failOn: 'truncated' });
    const { format, width, height, autoOrient } = await image.metadata();
    if (!(format in types)) throw new UploadError('badImage');
    // Lê a imagem inteira em tamanho mínimo, para achar um arquivo cortado.
    await image.resize(8).raw().toBuffer();
    return {
      bytes,
      width: autoOrient?.width ?? width,
      height: autoOrient?.height ?? height,
      ...types[format as keyof typeof types],
    };
  } catch {
    throw new UploadError('badImage');
  }
}

const openZip = (file: string) =>
  new Promise<ZipFile>((resolve, reject) => {
    open(file, { lazyEntries: true, autoClose: false }, (error, zip) =>
      error ? reject(error) : resolve(zip),
    );
  });

const listEntries = (zip: ZipFile) =>
  new Promise<Map<string, Entry>>((resolve, reject) => {
    const entries = new Map<string, Entry>();
    zip.on('entry', (entry: Entry) => {
      entries.set(entry.fileName, entry);
      zip.readEntry();
    });
    zip.on('end', () => resolve(entries));
    zip.on('error', reject);
    zip.readEntry();
  });

const readEntry = (zip: ZipFile, entry: Entry) =>
  new Promise<Buffer>((resolve, reject) => {
    // O yauzl confere se o conteúdo tem o tamanho anunciado, então o limite vale antes de abrir.
    zip.openReadStream(entry, (error, stream) => {
      if (error) return reject(error);
      const chunks: Buffer[] = [];
      stream.on('data', (chunk: Buffer) => chunks.push(chunk));
      stream.on('end', () => resolve(Buffer.concat(chunks)));
      stream.on('error', reject);
    });
  });

/** Entrega as páginas de um CBZ ou ZIP na ordem de leitura, uma por vez. */
export async function* readPages(file: string): AsyncGenerator<CheckedImage> {
  let zip: ZipFile | undefined;
  try {
    zip = await openZip(file);
    // O índice pode estar danificado, ou ter nomes que apontam para fora do arquivo.
    const entries = await listEntries(zip).catch(() => {
      throw new UploadError('corrupt');
    });
    const names = pageNames([...entries.keys()]);
    if (names.length === 0) throw new UploadError('noImages');
    if (names.length > PAGES_MAX) throw new UploadError('tooManyPages');
    for (const name of names) {
      const entry = entries.get(name) as Entry;
      if (entry.uncompressedSize > IMAGE_MAX_BYTES) throw new UploadError('tooLarge');
      const bytes = await readEntry(zip, entry).catch(() => {
        throw new UploadError('corrupt');
      });
      yield await checkImage(bytes);
    }
  } catch (error) {
    throw error instanceof UploadError || zip ? error : new UploadError('corrupt');
  } finally {
    zip?.close();
  }
}
