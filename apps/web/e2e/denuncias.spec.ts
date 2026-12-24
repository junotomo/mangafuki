import { randomUUID } from 'node:crypto';
import AxeBuilder from '@axe-core/playwright';
import { type Browser, expect, type Page, test } from '@playwright/test';
import { chapterFile, createSeries, newEmail, sendChapter, signUp, signUpAdmin, useOwnAddress } from './helpers';

/** Separa estes comentários dos que outros testes denunciam ao mesmo tempo. */
let mark: string;
let id: string;
let author: Page;
test.beforeEach(async ({ context, page, browser }) => {
  await useOwnAddress(context);
  await signUpAdmin(page);
  mark = randomUUID().slice(0, 8);
  id = (await (await createSeries(page.request, `Mural ${mark}`)).json()).id;
  expect((await sendChapter(page.request, { series: id, number: '1' }, await chapterFile())).status()).toBe(201);
  author = await member(browser, 'Caio');
});
test.afterEach(() => author.context().close());

async function member(browser: Browser, name = 'Bia') {
  const context = await browser.newContext();
  await useOwnAddress(context);
  const page = await context.newPage();
  await signUp(page, newEmail(), name);
  return page;
}

async function comment(text: string, more: object = {}): Promise<string> {
  const sent = await author.request.post('/api/comentarios', { data: { series: id, text: `${text} ${mark}`, ...more } });
  expect(sent.status()).toBe(201);
  return (await sent.json()).id;
}

const report = async (page: Page, comment: string) =>
  expect((await page.request.post(`/api/comentarios/${comment}/denuncia`)).status()).toBe(200);
const items = (page: Page) => page.getByRole('article').filter({ hasText: mark });

test('o administrador mantém um comentário e exclui outro', async ({ page, browser }) => {
  const [first, second] = [await member(browser), await member(browser)];
  const kept = await comment('Não gostei');
  const removed = await comment('Compre aqui', { number: 1, spoiler: true });
  await comment('Sem denúncia');
  await report(first, kept);
  for (const person of [first, second]) await report(person, removed);

  await page.goto('/pt-BR/conta');
  await page.getByRole('region', { name: 'Denúncias' }).getByRole('link', { name: 'Ver denúncias' }).click();
  await expect(page).toHaveURL('/pt-BR/denuncias');
  // O mais denunciado vem antes.
  await expect(items(page)).toHaveCount(2);
  await expect(items(page).nth(0)).toContainText('Comentário de Caio2 denúncias');
  await expect(items(page).nth(0)).toContainText('Contém spoiler');
  await expect(items(page).nth(0).getByRole('link')).toHaveAttribute('href', `/pt-BR/manga/${id}/1`);
  await expect(items(page).nth(1)).toContainText('1 denúncia');
  await expect(items(page).nth(1).getByRole('link')).toHaveAttribute('href', `/pt-BR/manga/${id}`);

  await items(page).nth(1).getByRole('button', { name: 'Manter comentário' }).click();
  await expect(items(page)).toHaveCount(1);
  await expect(page.getByRole('heading', { level: 1, name: 'Denúncias' })).toBeFocused();
  await items(page).getByRole('button', { name: 'Excluir comentário' }).click();
  await page.getByRole('dialog', { name: 'Excluir o comentário de Caio?' }).getByRole('button', { name: 'Excluir' }).click();
  await expect(items(page)).toHaveCount(0);

  await first.goto(`/pt-BR/manga/${id}`);
  await expect(first.getByText(`Não gostei ${mark}`)).toBeVisible();
  const inChapter = await first.request.get(`/api/comentarios?manga=${id}&capitulo=1`);
  expect((await inChapter.json()).count).toBe(0);

  // Quem já denunciou não traz o comentário de volta. Outra pessoa traz.
  await report(first, kept);
  await page.reload();
  await expect(items(page)).toHaveCount(0);
  await report(second, kept);
  await page.reload();
  await expect(items(page)).toContainText('1 denúncia');
  // Se o autor apaga, não há mais o que resolver.
  await author.request.delete(`/api/comentarios/${kept}`);
  await page.reload();
  await expect(items(page)).toHaveCount(0);
  for (const person of [first, second]) await person.context().close();
});

test('só o administrador vê e resolve as denúncias', async ({ page, browser, playwright, baseURL }) => {
  const reader = await member(browser);
  const reported = await comment('Fica na lista');
  await report(reader, reported);
  const visitor = await playwright.request.newContext({ baseURL });
  expect((await visitor.get('/pt-BR/denuncias')).status()).toBe(404);
  expect((await reader.request.get('/pt-BR/denuncias')).status()).toBe(404);
  const path = `/api/comentarios/${reported}/denuncia`;
  expect((await visitor.delete(path)).status()).toBe(401);
  for (const person of [reader, author]) expect((await person.request.delete(path)).status()).toBe(403);
  await reader.goto('/pt-BR/conta');
  await expect(reader.getByRole('region', { name: 'Aparência' })).toBeVisible();
  await expect(reader.getByRole('link', { name: 'Ver denúncias' })).toHaveCount(0);
  await page.goto('/pt-BR/denuncias');
  await expect(items(page)).toHaveCount(1);
  await visitor.dispose();
  await reader.context().close();
});

test('denúncias sem falhas de acessibilidade', async ({ page, browser }) => {
  const reader = await member(browser);
  await report(reader, await comment('Um texto comprido '.repeat(20)));
  await reader.context().close();
  for (const theme of ['Claro', 'Escuro']) {
    await page.goto('/pt-BR/conta');
    await page.getByRole('radio', { name: theme }).click();
    for (const width of [390, 1280]) {
      await page.setViewportSize({ width, height: 844 });
      for (const path of ['conta', 'denuncias']) {
        await page.goto(`/pt-BR/${path}`);
        await expect(page.getByRole('heading', { name: 'Denúncias' })).toBeVisible();
        const { violations } = await new AxeBuilder({ page }).analyze();
        expect(violations.map((violation) => `${path} ${theme} ${width} ${violation.id}`)).toEqual([]);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
      }
    }
  }
});
