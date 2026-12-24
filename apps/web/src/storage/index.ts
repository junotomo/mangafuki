import 'server-only';
import { bucket } from './bucket';
import { folder } from './folder';

export interface Storage {
  putFile(key: string, bytes: Uint8Array, contentType: string): Promise<void>;
  /** Devolve `null` se o arquivo não existir. */
  readFile(key: string): Promise<{ size: number; body: ReadableStream<Uint8Array> } | null>;
  /** Apaga um arquivo, ou uma pasta com tudo o que há nela. */
  removeFiles(key: string): Promise<void>;
  /**
   * Endereço para o navegador enviar um arquivo direto, sem passar pelo site.
   * Devolve `null` se o armazenamento não aceita. Aproveita para apagar os envios esquecidos.
   */
  openUpload(key: string, forgotten: { prefix: string; before: Date }): Promise<string | null>;
}

/** Usa o serviço de arquivos quando ele está configurado. Só este módulo sabe onde as imagens estão. */
const storage = (): Storage => (process.env.S3_BUCKET ? bucket : folder);

export const putFile: Storage['putFile'] = (...args) => storage().putFile(...args);
export const readFile: Storage['readFile'] = (...args) => storage().readFile(...args);
export const removeFiles: Storage['removeFiles'] = (...args) => storage().removeFiles(...args);
export const openUpload: Storage['openUpload'] = (...args) => storage().openUpload(...args);
