import { randomUUID } from 'node:crypto';
import { access } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { type Browser, expect, type Page, test } from '@playwright/test';
import pg from 'pg';
import { databaseUrl } from '../playwright.config';
import { chapterFile, createSeries, newEmail, sendChapter, signUp, signUpAdmin, useOwnAddress } from './helpers';

const storage = `${import.meta.dirname}/../test-results/storage`;
const mark = randomUUID().slice(0, 8);
const title = `O último trem ${mark}`;
let id: string;

async function add(page: Page, number: string, language = 'ja'): Promise<{ pages: string[] }> {
  const sent = await sendChapter(page.request, { series: id, number, language }, await chapterFile());
  expect(sent.status()).toBe(201);
  return sent.json();
}

const statusOf = async (page: Page, path: string) => (await page.request.get(path)).status();

test.beforeEach(async ({ context, page }) => {
  await useOwnAddress(context);
  await signUpAdmin(page);
  id = (await (await createSeries(page.request, title)).json()).id;
});

async function newReader(browser: Browser) {
  const context = await browser.newContext();
  await useOwnAddress(context);
  const reader = await context.newPage();
  await signUp(reader, newEmail());
  return reader;
}

test('excluir um capítulo apaga as páginas nos dois idiomas', async ({ page, browser }) => {
  const kept = await add(page, '1');
  const reader = await newReader(browser);
  await reader.request.put(`/api/favoritos/${id}`);
  const gone = [...(await add(page, '2.5')).pages, ...(await add(page, '2.5', 'en')).pages];
  for (const file of gone) expect(await statusOf(page, `/api/paginas/${file}`)).toBe(200);
  expect((await (await reader.request.get('/api/avisos')).json()).fresh).toBe(1);

  await page.goto(`/pt-BR/manga/${id}`);
  const open = page.getByRole('button', { name: 'Excluir o capítulo 2,5' });
  await open.click();
  const dialog = page.getByRole('dialog', { name: 'Excluir o capítulo 2,5?' });
  await expect(dialog.getByRole('button', { name: 'Cancelar' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(open).toBeFocused();
  expect(await statusOf(page, `/api/paginas/${gone[0]}`)).toBe(200);

  const db = new pg.Client({ connectionString: databaseUrl });
  await db.connect();
  const { rows } = await db.query('select storage_key from pages where id = any($1)', [gone]);
  await db.end();
  const files = rows.map((row) => `${storage}/${row.storage_key}`);
  expect(files).toHaveLength(4);
  for (const file of files) await access(file);

  // Uma falha explica o motivo e mantém o capítulo.
  await page.route('**/api/mangas/**', (route) => route.abort(), { times: 1 });
  await open.click();
  await dialog.getByRole('button', { name: 'Excluir' }).click();
  await expect(dialog.getByRole('alert')).toHaveText('Não deu certo. Tente de novo.');
  await dialog.getByRole('button', { name: 'Excluir' }).click();
  await expect(dialog).toBeHidden();
  await expect(open).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Capítulos', exact: true })).toBeFocused();
  await expect(page.getByRole('link', { name: /^Capítulo 1/ })).toBeVisible();
  for (const file of gone) expect(await statusOf(page, `/api/paginas/${file}`)).toBe(404);
  expect(await statusOf(page, `/api/paginas/${kept.pages[0]}`)).toBe(200);
  for (const file of files) await expect(access(file)).rejects.toThrow();
  expect(await (await reader.request.get('/api/avisos')).json()).toEqual({ fresh: 0, items: [] });
  await reader.context().close();
});

test('excluir o mangá apaga tudo e volta para a biblioteca', async ({ page }) => {
  const { pages } = await add(page, '1');
  const cover = `${storage}/covers/${id}.png`;
  await access(cover);
  await page.goto('/pt-BR/biblioteca');
  await page.getByRole('link', { name: title, exact: true }).first().click();
  await page.getByRole('button', { name: 'Excluir mangá' }).click();
  await page.getByRole('dialog', { name: `Excluir ${title}?` }).getByRole('button', { name: 'Excluir' }).click();
  await expect(page).toHaveURL('/pt-BR/biblioteca');
  await expect(page.getByRole('heading', { level: 1, name: 'Biblioteca' })).toBeVisible();
  await expect(page.locator(`a[href$="/manga/${id}"]`)).toHaveCount(0);
  expect(await statusOf(page, `/api/paginas/${pages[0]}`)).toBe(404);
  expect(await statusOf(page, `/api/capas/${id}`)).toBe(404);
  expect(await statusOf(page, `/pt-BR/manga/${id}`)).toBe(404);
  await expect(access(cover)).rejects.toThrow();
});

test('só o administrador exclui', async ({ page, browser, playwright, baseURL }) => {
  const { pages } = await add(page, '1');
  const reader = await newReader(browser);
  await reader.goto(`/pt-BR/manga/${id}`);
  await expect(reader.getByRole('link', { name: /^Capítulo 1/ })).toBeVisible();
  await expect(reader.getByRole('button', { name: /^Excluir/ })).toHaveCount(0);
  const visitor = await playwright.request.newContext({ baseURL });
  for (const path of [`/api/mangas/${id}`, `/api/mangas/${id}/capitulos/1`]) {
    expect((await reader.request.delete(path)).status()).toBe(403);
    expect((await visitor.delete(path)).status()).toBe(401);
  }
  expect(await statusOf(page, `/api/paginas/${pages[0]}`)).toBe(200);
  for (const path of ['/api/mangas/x', `/api/mangas/${id}/capitulos/9`, `/api/mangas/${id}/capitulos/x`]) {
    expect((await page.request.delete(path)).status()).toBe(404);
  }
  await visitor.dispose();
  await reader.context().close();
});

test('excluir durante um envio do mesmo capítulo termina sem erro', async ({ page }) => {
  test.setTimeout(60_000);
  for (let round = 0; round < 5; round++) {
    await add(page, '1');
    const file = await chapterFile();
    const [sent, removed] = await Promise.all([
      sendChapter(page.request, { series: id, number: '1', language: 'en' }, file),
      page.request.delete(`/api/mangas/${id}/capitulos/1`),
    ]);
    expect([sent.status(), removed.status()]).toEqual([201, 200]);
    // O envio chegou antes e saiu junto, ou chegou depois e ficou sozinho.
    const files: string[] = (await sent.json()).pages;
    const statuses = await Promise.all(files.map((file) => statusOf(page, `/api/paginas/${file}`)));
    expect(new Set(statuses).size).toBe(1);
    const again = await page.request.delete(`/api/mangas/${id}/capitulos/1`);
    expect(again.status()).toBe(statuses[0]);
  }
});

test('excluir o mangá durante um envio termina sem erro', async ({ page }) => {
  test.setTimeout(60_000);
  const file = await chapterFile();
  for (let round = 0; round < 5; round++) {
    id = (await (await createSeries(page.request, title)).json()).id;
    await add(page, '1');
    const [sent, removed] = await Promise.all([
      sendChapter(page.request, { series: id, number: '1', language: 'en' }, file),
      page.request.delete(`/api/mangas/${id}`),
    ]);
    expect(removed.status()).toBe(200);
    expect([201, 404]).toContain(sent.status());
    expect(await statusOf(page, `/pt-BR/manga/${id}`)).toBe(404);
  }
});

test('confirmação sem falhas de acessibilidade', async ({ page }) => {
  await add(page, '1');
  for (const theme of ['Claro', 'Escuro']) {
    await page.goto('/pt-BR/conta');
    await page.getByRole('radio', { name: theme }).click();
    for (const width of [390, 1280]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(`/pt-BR/manga/${id}`);
      for (const name of ['Excluir o capítulo 1', 'Excluir mangá']) {
        await page.getByRole('button', { name }).click();
        await expect(page.getByRole('dialog')).toBeVisible();
        const { violations } = await new AxeBuilder({ page }).analyze();
        expect(violations.map((violation) => `${name} ${theme} ${width} ${violation.id}`)).toEqual([]);
        await page.keyboard.press('Escape');
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    }
  }
});
