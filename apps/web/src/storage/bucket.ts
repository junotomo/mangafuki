import 'server-only';
import {
  DeleteObjectsCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  NoSuchKey,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { requireEnv } from '@/env';
import type { Storage } from './index';

const UPLOAD_SECONDS = 15 * 60;

let client: S3Client | undefined;

function connect() {
  client ??= new S3Client({
    endpoint: requireEnv('S3_ENDPOINT'),
    region: requireEnv('S3_REGION'),
    credentials: {
      accessKeyId: requireEnv('S3_ACCESS_KEY_ID'),
      secretAccessKey: requireEnv('S3_SECRET_ACCESS_KEY'),
    },
    // Nem todo serviço compatível aceita o balde no nome do servidor ou as somas de verificação novas.
    forcePathStyle: true,
    requestChecksumCalculation: 'WHEN_REQUIRED',
    responseChecksumValidation: 'WHEN_REQUIRED',
  });
  return { client, Bucket: requireEnv('S3_BUCKET') };
}

/** Apaga os arquivos que começam com o texto, ou só os modificados antes de uma data. */
async function removeByPrefix(Prefix: string, before?: Date) {
  const { client, Bucket } = connect();
  let ContinuationToken: string | undefined;
  do {
    const page = await client.send(new ListObjectsV2Command({ Bucket, Prefix, ContinuationToken }));
    const Objects = (page.Contents ?? [])
      .filter(({ LastModified }) => !before || (LastModified && LastModified < before))
      .map(({ Key }) => ({ Key }));
    if (Objects.length > 0) {
      const { Errors } = await client.send(new DeleteObjectsCommand({ Bucket, Delete: { Objects, Quiet: true } }));
      if (Errors?.length) throw new Error(`Arquivos não apagados: ${Errors.length} em ${Prefix}`);
    }
    ContinuationToken = page.NextContinuationToken;
  } while (ContinuationToken);
}

/** Imagens em um serviço compatível com S3. */
export const bucket: Storage = {
  async putFile(Key, Body, ContentType) {
    const { client, Bucket } = connect();
    await client.send(new PutObjectCommand({ Bucket, Key, Body, ContentType }));
  },

  async readFile(Key) {
    const { client, Bucket } = connect();
    try {
      const { Body, ContentLength } = await client.send(new GetObjectCommand({ Bucket, Key }));
      if (!Body || ContentLength === undefined) return null;
      return { size: ContentLength, body: Body.transformToWebStream() as ReadableStream<Uint8Array> };
    } catch (error) {
      if (error instanceof NoSuchKey) return null;
      throw error;
    }
  },

  removeFiles: (key) => removeByPrefix(key),

  async openUpload(key, forgotten) {
    const { client, Bucket } = connect();
    // Um envio interrompido deixa o arquivo para trás. Se a limpeza falhar, a próxima tenta de novo.
    await removeByPrefix(forgotten.prefix, forgotten.before).catch((error) =>
      console.error('Envios antigos não apagados.', error),
    );
    return getSignedUrl(client, new PutObjectCommand({ Bucket, Key: key }), { expiresIn: UPLOAD_SECONDS });
  },
};
