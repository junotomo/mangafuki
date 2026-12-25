import { randomUUID } from 'node:crypto';
import AxeBuilder from '@axe-core/playwright';
import { type Browser, expect, type Page, test } from '@playwright/test';
import pg from 'pg';
import { databaseUrl } from '../playwright.config';
import {
  chapterFile,
  createSeries,
  newEmail,
  password,
  sendChapter,
  signUp,
  signUpAdmin,
  upload,
  useOwnAddress,
} from './helpers';

test.beforeEach(({ context }) => useOwnAddress(context));

/** Cada teste tem um administrador com dois mangás de um capítulo. */
let admin: Page;
let series: { id: string; title: string }[];
test.beforeEach(async ({ browser }) => {
  admin = await newPage(browser);
  await signUpAdmin(admin);
  series = [];
  for (const title of ['O farol', 'A lontra']) {
    series.push(await (await createSeries(admin.request, `${title} ${randomUUID().slice(0, 8)}`)).json());
  }
  for (const { id } of series) await add(id, '1');
});
test.afterEach(() => admin.context().close());

async function newPage(browser: Browser) {
  const context = await browser.newContext();
  await useOwnAddress(context);
  return context.newPage();
}

async function add(id: string, number: string, more: Record<string, string> = {}) {
  const sent = await sendChapter(admin.request, { series: id, number, ...more }, await chapterFile());
  expect(sent.status()).toBe(201);
}

const idOf = (index: number) => series[index]?.id ?? '';
const titleOf = (index: number) => series[index]?.title ?? '';
const like = async (page: Page, index = 0) =>
  expect((await page.request.put(`/api/favoritos/${idOf(index)}`)).status()).toBe(200);
const bell = (page: Page) => page.getByRole('button', { name: /^Notificações/ });
const panel = (page: Page) => page.getByRole('region', { name: 'Notificações' });
const list = async (page: Page) => (await page.request.get('/api/avisos')).json();

test('favoritar continua depois de recarregar, filtra a biblioteca e pode ser desfeito', async ({ page }) => {
  await signUp(page, newEmail());
  for (const index of [0, 1]) {
    await page.goto(`/pt-BR/manga/${idOf(index)}`);
    await expect(page.getByText('Favorite para receber avisos de capítulos novos.')).toBeVisible();
    await page.getByRole('button', { name: 'Favoritar' }).click();
    await expect(page.getByRole('button', { name: 'Nos favoritos' })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByText('Você recebe um aviso quando sair capítulo novo.')).toBeVisible();
  }
  await page.reload();
  await expect(page.getByRole('button', { name: 'Nos favoritos' })).toBeVisible();

  await page.goto('/pt-BR/biblioteca');
  await page.getByRole('radio', { name: 'Favoritos' }).click();
  await expect(page).toHaveURL(/mostrar=favorites/);
  await expect(page.getByRole('article').getByRole('heading')).toHaveText([titleOf(1), titleOf(0)]);

  // Desfazer também vale para quem volta à biblioteca.
  await page.getByRole('link', { name: titleOf(1), exact: true }).click();
  await page.getByRole('button', { name: 'Nos favoritos' }).click();
  await expect(page.getByRole('button', { name: 'Favoritar' })).toBeEnabled();
  await expect(page.getByRole('button', { name: 'Favoritar' })).toHaveAttribute('aria-disabled', 'false');
  await page.goBack();
  await expect(page.getByRole('article').getByRole('heading')).toHaveText([titleOf(0)]);
});

test('sem conta, favoritar abre a janela de entrar e guarda o favorito', async ({ page, browser }) => {
  const email = newEmail();
  const member = await newPage(browser);
  await signUp(member, email);
  await member.context().close();

  await page.goto(`/pt-BR/manga/${idOf(0)}`);
  await expect(bell(page)).toHaveCount(0);
  await page.getByRole('button', { name: 'Favoritar' }).click();
  const dialog = page.getByRole('dialog', { name: 'Entrar' });
  await expect(dialog.getByText('Entre na sua conta para favoritar.')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Favoritar' })).toBeFocused();
  for (const method of ['put', 'delete'] as const) {
    expect((await page.request[method](`/api/favoritos/${idOf(0)}`)).status()).toBe(401);
  }
  expect((await page.request.get('/api/avisos')).status()).toBe(401);
  await page.getByRole('button', { name: 'Favoritar' }).click();
  await dialog.getByLabel('E-mail').fill(email);
  await dialog.getByLabel('Senha').fill(password);
  await dialog.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Nos favoritos' })).toBeVisible();
  await expect(page).toHaveURL(`/pt-BR/manga/${idOf(0)}`);
  await expect(bell(page)).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Nos favoritos' })).toBeVisible();
  expect((await page.request.put(`/api/favoritos/${randomUUID()}`)).status()).toBe(404);
});

test('três capítulos enviados juntos viram um aviso para cada pessoa, menos para quem enviou', async ({
  page,
  browser,
}) => {
  await signUp(page, newEmail());
  const other = await newPage(browser);
  await signUp(other, newEmail());
  for (const person of [page, other, admin]) await like(person);

  await admin.goto(`/pt-BR/adicionar?manga=${idOf(0)}`);
  const files = [];
  for (const number of [2, 3, 4]) files.push(upload(`cap ${number}.cbz`, await chapterFile()));
  await admin.locator('input[type="file"][multiple]').setInputFiles(files);
  await admin.getByRole('checkbox', { name: /autoriza|direito/i }).check();
  await admin.locator('form button[type="submit"]').click();
  await expect.poll(async () => (await list(page)).items[0]?.chapters.length).toBe(3);

  // Trocar as páginas ou trazer a tradução de um capítulo não avisa de novo.
  await add(idOf(0), '4', { language: 'en' });
  await add(idOf(0), '4', { replace: 'yes' });
  for (const person of [page, other]) {
    await person.goto('/pt-BR');
    await expect(person.getByRole('button', { name: 'Notificações, 1 nova' })).toBeVisible();
    await bell(person).click();
    await expect(panel(person).getByRole('listitem')).toHaveCount(1);
    await expect(panel(person).getByRole('listitem')).toContainText(`${titleOf(0)} Capítulos 2, 3 e 4`);
  }
  expect(await list(admin)).toEqual({ fresh: 0, items: [] });
  await other.context().close();
});

test('o número do sino muda ao abrir um aviso e ao marcar como lidas', async ({ page, browser }) => {
  await signUp(page, newEmail());
  await like(page);
  await add(idOf(0), '2', { title: 'A maré' });
  await add(idOf(0), '3');
  await add(idOf(0), '4');
  await page.goto('/pt-BR');
  await page.getByRole('button', { name: 'Notificações, 3 novas' }).click();
  await expect(panel(page).getByRole('listitem')).toHaveCount(3);
  await page.keyboard.press('Escape');
  await expect(panel(page)).toHaveCount(0);
  await expect(bell(page)).toBeFocused();
  await bell(page).click();
  await panel(page).getByRole('link', { name: 'Capítulo 2: A maré' }).click();
  await expect(page).toHaveURL(`/pt-BR/manga/${idOf(0)}/2`);

  await page.goto('/pt-BR');
  await page.getByRole('button', { name: 'Notificações, 2 novas' }).click();
  await panel(page).getByRole('button', { name: 'Marcar como lidas' }).click();
  await expect(page.getByRole('button', { name: 'Notificações', exact: true })).toBeVisible();
  await expect(panel(page)).toBeFocused();
  await expect(panel(page).getByText('Novo', { exact: true })).toHaveCount(0);

  const { items } = await list(page);
  const db = new pg.Client({ connectionString: databaseUrl });
  await db.connect();
  const { rows } = await db.query(
    'select read_at is not null as read, opened_at is not null as opened from notices where id = any($1) order by updated_at desc',
    [items.map(({ id }: { id: string }) => id)],
  );
  await db.end();
  expect(rows).toEqual([
    { read: true, opened: false },
    { read: true, opened: false },
    { read: true, opened: true },
  ]);

  // Outra pessoa não abre um aviso que não é dela.
  const other = await newPage(browser);
  await signUp(other, newEmail());
  expect((await other.request.post(`/api/avisos/${items[0].id}`)).status()).toBe(404);
  await other.context().close();

  // Um capítulo que chega depois, no mesmo envio, faz o aviso voltar a ser novo.
  const batch = randomUUID();
  await add(idOf(0), '5', { batch });
  await page.request.patch('/api/avisos', { data: { until: new Date().toISOString() } });
  expect((await list(page)).fresh).toBe(0);
  await add(idOf(0), '6', { batch });
  const after = await list(page);
  expect([after.fresh, after.items.length, after.items[0].chapters.length]).toEqual([1, 4, 2]);
});

test('com os avisos desligados na Conta, nenhum aviso é criado', async ({ page }) => {
  await signUp(page, newEmail());
  await like(page);
  await page.goto('/pt-BR/conta');
  const saved = page.waitForResponse((response) => response.request().method() === 'PATCH');
  await page.getByRole('checkbox', { name: /^Avisar quando sair/ }).uncheck();
  await saved;
  await add(idOf(0), '2');
  await page.goto(`/pt-BR/manga/${idOf(0)}`);
  await expect(page.getByText('Os avisos estão desligados na sua Conta.')).toBeVisible();
  await bell(page).click();
  await expect(panel(page).getByText('Nenhum aviso ainda.')).toBeVisible();
});

test('sino e favoritos sem falhas de acessibilidade', async ({ page }) => {
  await signUp(page, newEmail());
  for (const index of [0, 1]) await like(page, index);
  const batch = randomUUID();
  for (const number of ['2', '3', '4', '5', '6', '7']) await add(idOf(0), number, { batch });
  await add(idOf(1), '2', { title: 'O caminho do rio' });
  for (const theme of ['Claro', 'Escuro']) {
    await page.goto('/pt-BR/conta');
    await page.getByRole('radio', { name: theme }).click();
    for (const width of [360, 390, 1280]) {
      await page.setViewportSize({ width, height: 844 });
      for (const path of [`manga/${idOf(0)}`, 'biblioteca?mostrar=favorites']) {
        await page.goto(`/pt-BR/${path}`);
        await bell(page).click();
        await expect(panel(page).getByText('6 capítulos novos, do 2 ao 7')).toBeVisible();
        const { violations } = await new AxeBuilder({ page }).analyze();
        expect(violations.map(({ id }) => `${path} ${theme} ${width} ${id}`)).toEqual([]);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
      }
    }
  }
});
