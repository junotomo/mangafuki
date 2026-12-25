import { randomUUID } from 'node:crypto';
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { chapterFile, createSeries, image, newEmail, password, sendChapter, signUp, signUpAdmin, useOwnAddress } from './helpers';

test.beforeEach(({ context }) => useOwnAddress(context));

/** Separa estes mangás dos que outros testes criam. */
const mark = randomUUID().slice(0, 8);
const rain = `O carteiro da chuva ${mark}`;
const whale = `A baleia voadora ${mark}`;

test.beforeAll(async ({ browser }) => {
  const context = await browser.newContext();
  await useOwnAddress(context);
  const page = await context.newPage();
  await signUpAdmin(page);
  for (const [title, originalTitle, language] of [
    [rain, `雨の配達人${mark}`, 'ja'],
    [whale, `空飛ぶクジラ${mark}`, 'en'],
  ] as const) {
    const created = await page.request.post('/api/mangas', {
      multipart: {
        title,
        originalTitle,
        rights: 'yes',
        cover: { name: 'capa.png', mimeType: 'image/png', buffer: await image(20) },
      },
    });
    const { id: series } = await created.json();
    for (const number of ['1', '2']) {
      const sent = await sendChapter(page.request, { series, number, language }, await chapterFile());
      expect(sent.status()).toBe(201);
    }
  }
  await context.close();
});

const search = (page: Page) => page.getByRole('searchbox', { name: 'Buscar mangá' });
const cards = (page: Page) => page.getByRole('article').filter({ hasText: mark }).getByRole('heading');

test('a busca acha pelo título em japonês e abre o mangá', async ({ page }) => {
  await page.goto('/pt-BR');
  await search(page).fill(`carteiro da chuva ${mark}`);
  await expect(page.getByRole('status').filter({ hasText: '1 mangá encontrado' })).toHaveCount(1);
  await search(page).fill(`雨の配達人${mark}`);
  const read = page.getByRole('link', { name: `Ler ${rain}, Cap. 1` });
  await expect(read).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(read).toHaveCount(0);
  await search(page).fill(`雨の配達人${mark} nada`);
  await expect(page.getByRole('status').filter({ hasText: 'Nenhum mangá com esse nome.' })).toHaveCount(1);

  await search(page).fill(`雨の配達人${mark}`);
  await expect(read).toBeVisible();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(rain);
  await expect(search(page)).toHaveValue('');

  // Escolher o mangá que já está aberto também fecha a busca.
  await search(page).fill(`雨の配達人${mark}`);
  await expect(read).toBeVisible();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(search(page)).toHaveValue('');

  await search(page).fill(`雨の配達人${mark}`);
  await read.click();
  await expect(page.getByRole('img', { name: 'Página 1 de 2' })).toBeVisible();
});

test('um mangá sem capítulos aparece no Início, na biblioteca e na busca, sem botão de ler', async ({ page }) => {
  const title = `O farol ${randomUUID().slice(0, 8)}`;
  await signUpAdmin(page);
  expect((await createSeries(page.request, title)).status()).toBe(201);
  await page.context().clearCookies();
  await page.goto('/pt-BR/biblioteca');
  const card = page.getByRole('article').filter({ hasText: title });
  await expect(card).toContainText('Ainda não dá para ler');
  await expect(card.getByRole('link')).toHaveCount(1);
  await search(page).fill(title);
  await expect(page.getByRole('status').filter({ hasText: '1 mangá encontrado' })).toHaveCount(1);
  await expect(page.getByRole('link', { name: `Ler ${title}` })).toHaveCount(0);
  await page.goto('/pt-BR');
  await page.getByRole('region', { name: 'Para conhecer' }).getByRole('link', { name: title }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
  await expect(page.getByText('Nenhum capítulo ainda')).toBeVisible();
});

test('o cartão mostra a nota e o último capítulo do MangaDex, só quando ele informa', async ({ page }) => {
  await signUpAdmin(page);
  const id = randomUUID().slice(0, 8);
  for (const [title, mangadexId] of [
    [`Com nota ${id}`, '0f3b1c1e-1111-4222-8333-444455556666'],
    [`Sem nota ${id}`, '0f3b1c1e-1111-4222-8333-444455557777'],
  ] as const) {
    const cover = { name: 'capa.png', mimeType: 'image/png', buffer: await image(20) };
    const created = await page.request.post('/api/mangas', { multipart: { title, mangadexId, rights: 'yes', cover } });
    expect(created.status()).toBe(201);
  }
  const card = (title: string) => page.getByRole('article').filter({ hasText: `${title} ${id}` });
  // Os números chegam depois da primeira visita.
  await expect(async () => {
    await page.goto('/pt-BR/biblioteca');
    await expect(card('Com nota')).toContainText('Nota9,55', { timeout: 500 });
  }).toPass();
  await expect(card('Com nota')).toContainText('Cap. 1202,5');
  await expect(card('Sem nota')).not.toContainText(/Nota9|Cap\./);
  await page.goto('/pt-BR');
  await expect(card('Com nota')).toContainText('Cap. 1202,5');

  // A página do mangá lista os capítulos, e a leitura abre no site da editora.
  await card('Com nota').getByRole('link').click();
  const chapters = page.getByRole('region', { name: 'Capítulos' });
  await expect(chapters.getByRole('listitem')).toHaveCount(2);
  const first = chapters.getByRole('link', { name: 'Capítulo 1202,5: Chuva' });
  await expect(first).toContainText('Ler em MANGA Plus');
  await expect(first).toHaveAttribute('href', 'https://mangaplus.shueisha.co.jp/viewer/1');
  await expect(first).toHaveAttribute('target', '_blank');
  await expect(chapters.getByRole('link', { name: 'Capítulo 1201: Sol' })).toHaveAttribute('href', 'https://yenpress.com/chuva');
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id }) => id)).toEqual([]);
});

test('a busca que falha avisa', async ({ page }) => {
  await page.goto('/pt-BR');
  await page.route('**/api/busca?*', (route) => route.abort());
  await search(page).fill('car');
  await expect(page.getByText('A busca falhou.')).toBeVisible();
});

test('a biblioteca filtra por idioma, ordena e guarda a escolha', async ({ page }) => {
  await page.goto('/pt-BR');
  await page.getByRole('link', { name: 'Biblioteca' }).first().click();
  await expect(cards(page)).toHaveText([whale, rain]);
  await expect(page.getByRole('radio', { name: 'Lidos há pouco' })).toHaveCount(0);
  await page.getByLabel('Ordenar por').selectOption('Nome, A a Z');
  await expect(page).toHaveURL('/pt-BR/biblioteca?ordem=title');
  await expect(cards(page)).toHaveText([whale, rain]);
  await page.getByRole('radio', { name: 'Só Japanese' }).click();
  await expect(cards(page)).toHaveText([rain]);
  await page.getByRole('link', { name: rain, exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(rain);
  await page.goBack();
  await expect(page.getByRole('radio', { name: 'Só Japanese' })).toBeChecked();
  await expect(cards(page)).toHaveText([rain]);

  // Entrar na conta também mantém os filtros.
  const email = newEmail();
  await signUp(page, email);
  await page.context().clearCookies();
  await page.goto('/pt-BR/biblioteca?idioma=ja');
  await page.getByRole('link', { name: 'Entrar' }).click();
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha').fill(password);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page).toHaveURL('/pt-BR/biblioteca?idioma=ja');
});

test('quem tem conta filtra os lidos há pouco e continua de onde estava', async ({ page }) => {
  await signUp(page, newEmail());
  await page.goto('/pt-BR/biblioteca?mostrar=recent');
  await expect(page.getByText('Nenhum mangá com esses filtros.')).toBeVisible();
  await page.getByRole('link', { name: 'Limpar filtros' }).click();
  await expect(page.getByRole('radio', { name: 'Todos' })).toBeChecked();
  await page.getByRole('link', { name: rain, exact: true }).click();
  const saved = page.waitForResponse('**/api/leituras');
  await page.getByRole('link', { name: /^Capítulo 2/ }).click();
  expect((await saved).status()).toBe(201);
  await page.goto('/pt-BR/biblioteca?mostrar=recent');
  await expect(page.getByRole('article')).toHaveCount(1);
  await page.getByRole('link', { name: `Continuar: cap. 2, ${rain}` }).click();
  await expect(page).toHaveURL(/\/2$/);
});

test('biblioteca e busca sem falhas de acessibilidade', async ({ page }) => {
  for (const theme of ['Claro', 'Escuro']) {
    await page.goto('/pt-BR/conta');
    await page.getByRole('radio', { name: theme }).click();
    for (const width of [390, 650, 768, 1024, 1280]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto('/pt-BR/biblioteca');
      await search(page).fill(mark);
      await expect(page.getByRole('link', { name: `Ler ${rain}, Cap. 1` })).toBeVisible();
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.map(({ id }) => `${theme} ${width} ${id}`)).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    }
  }
});

test('os cartões têm a mesma altura, e o título em japonês fica só na página do mangá', async ({ page }) => {
  await signUpAdmin(page);
  const long = `${'Um título muito comprido '.repeat(6)}${mark}`;
  const cover = { name: 'capa.png', mimeType: 'image/png', buffer: await image(70) };
  await page.request.post('/api/mangas', { multipart: { title: long, rights: 'yes', cover } });
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/pt-BR/biblioteca');
    const mine = page.getByRole('article').filter({ hasText: mark });
    const heights = (selector: string) =>
      mine.locator(selector).evaluateAll((all) => all.map((one) => Math.round(one.getBoundingClientRect().height)));
    await expect(mine.filter({ hasText: long }).locator('img')).toHaveJSProperty('complete', true);
    expect(new Set(await heights('img')).size).toBe(1);
    expect(new Set(await heights('h2')).size).toBe(1);
    await expect(page.getByText(`雨の配達人${mark}`)).toHaveCount(0);
  }
  await page.getByRole('link', { name: rain, exact: true }).click();
  await expect(page.getByText(`雨の配達人${mark}`)).toBeVisible();
});
