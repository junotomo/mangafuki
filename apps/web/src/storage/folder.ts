import 'server-only';
import { createReadStream } from 'node:fs';
import { mkdir, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { Readable } from 'node:stream';
import { requireEnv } from '@/env';
import type { Storage } from './index';

const fileOf = (key: string) => path.join(/* turbopackIgnore: true */ requireEnv('STORAGE_DIR'), key);

/** Imagens em uma pasta do servidor, para desenvolver e testar. */
export const folder: Storage = {
  async putFile(key, bytes) {
    const file = fileOf(key);
    await mkdir(path.dirname(file), { recursive: true });
    // `wx` impede trocar uma imagem original que já existe.
    await writeFile(file, bytes, { flag: 'wx' });
  },

  async readFile(key) {
    const file = fileOf(key);
    const info = await stat(file).catch(() => null);
    if (!info) return null;
    return { size: info.size, body: Readable.toWeb(createReadStream(file)) as ReadableStream<Uint8Array> };
  },

  removeFiles: (key) => rm(fileOf(key), { recursive: true, force: true }),

  // O arquivo vem pelo próprio site.
  openUpload: async () => null,
};
