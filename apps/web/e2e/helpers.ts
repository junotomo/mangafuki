import { execFileSync } from 'node:child_process';
import { randomInt, randomUUID } from 'node:crypto';
import { type APIRequestContext, type BrowserContext, expect, type Page } from '@playwright/test';
import sharp from 'sharp';
import { databaseUrl } from '../playwright.config';
import { zip } from './zip';

export const password = 'senha-de-teste-1';
export const newEmail = () => `leitor-${randomUUID()}@exemplo.test`;

/** Usa um endereço de rede próprio, porque o site limita as tentativas por endereço. */
export function useOwnAddress(context: BrowserContext) {
  return context.setExtraHTTPHeaders({
    'x-forwarded-for': `10.${randomInt(20, 256)}.${randomInt(256)}.${randomInt(1, 255)}`,
  });
}

export async function signUp(page: Page, email: string, name = 'Bia') {
  await page.goto('/pt-BR/criar-conta');
  await page.getByLabel('Nome').fill(name);
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha').fill(password);
  await page.getByRole('button', { name: 'Criar conta' }).click();
  await expect(page).toHaveURL('/pt-BR');
}

/** Página lisa. A largura identifica cada uma. */
export const image = (width: number, format: 'png' | 'jpeg' | 'webp' = 'png') =>
  sharp({ create: { width, height: 30, channels: 3, background: '#a4dded' } })
    .toFormat(format)
    .toBuffer();

export const chapterFile = async () => zip({ '1.png': await image(21), '2.png': await image(22) });
export const upload = (name: string, buffer: Buffer) => ({ name, mimeType: 'application/octet-stream', buffer });

export async function signUpAdmin(page: Page) {
  const email = newEmail();
  await signUp(page, email, 'Ana');
  execFileSync('node', ['scripts/admin.ts', email], {
    env: { ...process.env, DATABASE_URL: databaseUrl },
  });
}

export async function createSeries(request: APIRequestContext, title: string, rights = 'yes') {
  return request.post('/api/mangas', {
    multipart: { title, rights, cover: { name: 'capa.png', mimeType: 'image/png', buffer: await image(20) } },
  });
}

export const sendChapter = (request: APIRequestContext, params: Record<string, string>, data: Buffer) =>
  request.post('/api/capitulos', {
    params: { number: '1', language: 'ja', rights: 'yes', file: 'cap 1.cbz', ...params },
    headers: { 'content-type': 'application/octet-stream' },
    data,
  });
