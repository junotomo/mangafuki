import AxeBuilder from '@axe-core/playwright';
import { type Browser, expect, type Page, test } from '@playwright/test';
import pg from 'pg';
import { databaseUrl } from '../playwright.config';
import { dayOf, periodStarts } from '../src/reading/periods';
import { chapterFile, createSeries, newEmail, sendChapter, signUp, signUpAdmin, useOwnAddress } from './helpers';

test.describe.configure({ mode: 'serial' });
test.beforeEach(({ context }) => useOwnAddress(context));

const db = new pg.Pool({ connectionString: databaseUrl, max: 1 });
const ids: string[] = [];
const name = (index: number) => `Popular ${String(index + 1).padStart(2, '0')}`;

/** Doze mangás com três capítulos. */
test.beforeAll(async ({ browser }) => {
  const context = await browser.newContext();
  await useOwnAddress(context);
  const page = await context.newPage();
  await signUpAdmin(page);
  const file = await chapterFile();
  for (let index = 0; index < 12; index++) {
    const { id } = await (await createSeries(page.request, name(index))).json();
    for (const number of ['1', '2', '3']) await sendChapter(page.request, { series: id, number }, file);
    ids.push(id);
  }
  await context.close();
});
test.beforeEach(() => db.query('truncate visits, favorites'));
test.afterAll(() => db.end());

/** Grava leitores direto no banco, para escolher o dia. */
async function addReaders(index: number, count: number, day: string) {
  for (let reader = 0; reader < count; reader++) {
    await db.query('insert into visits (reader, series_id, day) values ($1, $2, $3)', [
      `v:teste-${reader}`,
      ids[index],
      day,
    ]);
  }
}

async function read(page: Page, index: number, chapter: number) {
  const saved = page.waitForResponse('**/api/leituras');
  await page.goto(`/pt-BR/manga/${ids[index]}/${chapter}`);
  await saved;
}

const top = (page: Page) => page.getByRole('region', { name: 'Top 10 mais lidos' });
const banner = (page: Page) => page.getByRole('region', { name: 'Mais populares' });
const topTitles = (page: Page) => top(page).getByRole('heading', { level: 3 });

async function newReader(browser: Browser) {
  const context = await browser.newContext();
  await useOwnAddress(context);
  return context.newPage();
}

test('sem leituras, o Início não mostra o banner nem o Top 10', async ({ page }) => {
  await page.goto('/pt-BR');
  await expect(page.getByRole('heading', { name: 'Últimas atualizações' })).toBeVisible();
  await expect(banner(page)).toHaveCount(0);
  await expect(top(page)).toHaveCount(0);
});

test('duas contas valem dois leitores nas três abas, mesmo repetindo a leitura', async ({ browser }) => {
  const [first, second] = [await newReader(browser), await newReader(browser)];
  await signUp(first, newEmail());
  // A segunda pessoa lê antes de entrar, e continua valendo por uma.
  await read(second, 0, 1);
  await second.goto('/pt-BR');
  await expect(top(second).getByText('1 leitor', { exact: true })).toBeVisible();
  await signUp(second, newEmail());
  for (const page of [first, second]) for (const chapter of [1, 2, 3]) await read(page, 0, chapter);
  await first.goto('/pt-BR');
  for (const period of ['Semana', 'Mês', 'Ano']) {
    await top(first).getByRole('radio', { name: period }).click();
    await expect(top(first).getByRole('listitem')).toHaveCount(1);
    await expect(top(first).getByText('2 leitores')).toBeVisible();
  }
  await first.context().close();
  await second.context().close();
});

test('um visitante conta uma vez, e outro navegador é outra pessoa', async ({ page, browser }) => {
  for (const chapter of [1, 2, 1]) await read(page, 0, chapter);
  const other = await newReader(browser);
  await read(other, 0, 1);
  await page.goto('/pt-BR');
  await expect(top(page).getByText('2 leitores')).toBeVisible();
  await other.context().close();
});

test('mostra os dez primeiros em ordem e só os períodos com leituras', async ({ page }) => {
  const today = dayOf(new Date());
  for (let index = 0; index < 12; index++) await addReaders(index, 12 - index, today);
  await page.goto('/pt-BR');
  await expect(topTitles(page)).toHaveText(Array.from({ length: 10 }, (_, index) => name(index)));

  // Leituras antigas contam só no banner.
  await db.query('update visits set day = $1', ['2020-05-01']);
  await page.goto('/pt-BR');
  await expect(top(page)).toHaveCount(0);
  await expect(banner(page).getByRole('heading')).toHaveText(name(0));

  // No primeiro dia do ano, semana, mês e ano começam juntos ou em ordem diferente.
  const { year } = periodStarts(new Date());
  await db.query('update visits set day = $1', [year]);
  await page.goto('/pt-BR');
  await expect(top(page).getByRole('radio', { name: 'Ano' })).toBeVisible();
});

test('o banner passa por seis mangás e volta ao primeiro', async ({ page }) => {
  const today = dayOf(new Date());
  for (let index = 0; index < 7; index++) await addReaders(index, 9 - index, today);
  await page.goto('/pt-BR');
  const title = banner(page).getByRole('heading');
  const next = banner(page).getByRole('button', { name: 'Próximo mangá' });
  for (let index = 0; index < 6; index++) {
    await expect(title).toHaveText(name(index));
    await expect(banner(page).getByRole('button', { name: name(index) })).toHaveAttribute('aria-current', 'true');
    await next.click();
  }
  await expect(title).toHaveText(name(0));
  await banner(page).getByRole('button', { name: 'Mangá anterior' }).click();
  await expect(title).toHaveText(name(5));
  await banner(page).getByRole('button', { name: name(2) }).click();
  await expect(title).toHaveText(name(2));
  await banner(page).getByRole('link', { name: 'Ler cap. 1' }).click();
  await expect(page).toHaveURL(`/pt-BR/manga/${ids[2]}/1`);
});

test('leitores e favoritos somam na ordem do banner, e o Top 10 conta só leitores', async ({ page }) => {
  await signUp(page, newEmail());
  await addReaders(0, 2, dayOf(new Date()));
  await addReaders(1, 2, dayOf(new Date()));
  for (const index of [1, 2]) {
    expect((await page.request.put(`/api/favoritos/${ids[index]}`)).status()).toBe(200);
  }
  await page.goto('/pt-BR');
  for (const index of [1, 0, 2]) {
    await expect(banner(page).getByRole('heading')).toHaveText(name(index));
    await banner(page).getByRole('button', { name: 'Próximo mangá' }).click();
  }
  await expect(topTitles(page)).toHaveText([name(0), name(1)]);
});

test('banner e Top 10 sem falhas de acessibilidade', async ({ page }) => {
  const today = dayOf(new Date());
  for (let index = 0; index < 12; index++) await addReaders(index, 12 - index, today);
  for (const theme of ['Claro', 'Escuro']) {
    await page.goto('/pt-BR/conta');
    await page.getByRole('radio', { name: theme }).click();
    for (const width of [390, 768, 1024, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/pt-BR');
      await expect(banner(page)).toBeVisible();
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.map(({ id }) => `${theme} ${width} ${id}`)).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    }
  }
});
