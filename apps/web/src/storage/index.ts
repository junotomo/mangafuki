import 'server-only';
import { createReadStream } from 'node:fs';
import { mkdir, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { Readable } from 'node:stream';
import { requireEnv } from '@/env';

/**
 * Guarda as imagens em uma pasta do servidor.
 * O serviço de armazenamento ainda não foi escolhido. Quando for, só este arquivo muda.
 */
const fileOf = (key: string) => path.join(/* turbopackIgnore: true */ requireEnv('STORAGE_DIR'), key);

export async function putFile(key: string, bytes: Uint8Array) {
  const file = fileOf(key);
  await mkdir(path.dirname(file), { recursive: true });
  // `wx` impede trocar uma imagem original que já existe.
  await writeFile(file, bytes, { flag: 'wx' });
}

/** Devolve `null` se o arquivo não existir. */
export async function readFile(key: string) {
  const file = fileOf(key);
  const info = await stat(file).catch(() => null);
  if (!info) return null;
  return { size: info.size, body: Readable.toWeb(createReadStream(file)) as ReadableStream<Uint8Array> };
}

/** Apaga um arquivo, ou uma pasta com tudo o que há nela. */
export const removeFiles = (key: string) => rm(fileOf(key), { recursive: true, force: true });
