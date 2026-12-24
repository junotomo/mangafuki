import AxeBuilder from '@axe-core/playwright';
import { type Browser, expect, type Page, test } from '@playwright/test';
import pg from 'pg';
import { databaseUrl } from '../playwright.config';
import { chapterFile, createSeries, newEmail, password, sendChapter, signUp, signUpAdmin, useOwnAddress } from './helpers';

test.beforeEach(({ context }) => useOwnAddress(context));

/** Cada teste usa um mangá seu, com dois capítulos. */
let series: string;
test.beforeEach(async ({ browser }) => {
  const admin = await newPage(browser);
  await signUpAdmin(admin);
  series = (await (await createSeries(admin.request, 'Conversas')).json()).id;
  for (const number of ['1', '2']) {
    const sent = await sendChapter(admin.request, { series, number }, await chapterFile());
    expect(sent.status()).toBe(201);
  }
  await admin.context().close();
});

async function newPage(browser: Browser) {
  const context = await browser.newContext();
  await useOwnAddress(context);
  return context.newPage();
}

const field = (page: Page) => page.getByRole('textbox', { name: 'Escreva um comentário' });
const send = (page: Page) => page.getByRole('button', { name: 'Comentar', exact: true });
const items = (page: Page) => page.getByRole('list', { name: 'Comentários' }).getByRole('listitem');
const openManga = (page: Page) => page.goto(`/pt-BR/manga/${series}`);
async function openTalk(page: Page, chapter: number) {
  await page.goto(`/pt-BR/manga/${series}/${chapter}`);
  await page.getByRole('button', { name: /^Comentários/ }).click();
}
const post = (page: Page, data: object) => page.request.post('/api/comentarios', { data: { series, ...data } });

test('spoiler no capítulo 1 fica escondido para outra conta e não aparece no mangá', async ({ page, browser }) => {
  await signUp(page, newEmail(), 'Bia');
  await openTalk(page, 1);
  await field(page).fill('O gato era o maquinista');
  // As setas escrevem no campo e não viram a página.
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByText('1 / 2')).toBeVisible();
  await page.getByLabel('Contém spoiler').check();
  // Fechar o painel para ver a página não apaga o que foi escrito.
  await page.getByRole('button', { name: /^Comentários/ }).click();
  await expect(field(page)).toBeHidden();
  await page.getByRole('button', { name: /^Comentários/ }).click();
  await expect(field(page)).toHaveValue('O gato era o maquinista');
  await send(page).click();
  await expect(items(page)).toHaveCount(1);
  await expect(field(page)).toHaveValue('');
  await expect(page.getByRole('button', { name: 'Comentários (1)' })).toBeVisible();

  const other = await newPage(browser);
  await signUp(other, newEmail(), 'Caio');
  await openTalk(other, 1);
  await expect(items(other)).toContainText('Bia');
  await expect(other.getByText('O gato era o maquinista')).toHaveCount(0);
  await other.getByRole('button', { name: 'Mostrar spoiler' }).click();
  await expect(other.getByText('O gato era o maquinista')).toBeFocused();

  for (const path of ['', '/2']) {
    await other.goto(`/pt-BR/manga/${series}${path}`);
    if (path) await other.getByRole('button', { name: /^Comentários/ }).click();
    await expect(other.getByText('Ainda não há comentários.')).toBeVisible();
  }
  await other.context().close();
});

test('visitante escreve, entra na janela e o comentário sai sem trocar de página', async ({ page, browser }) => {
  const email = newEmail();
  const member = await newPage(browser);
  await signUp(member, email);
  expect((await post(member, { text: 'Adorei' })).status()).toBe(201);
  await member.context().close();

  await openManga(page);
  await expect(page.getByText('Adorei')).toBeVisible();
  await expect(page.getByRole('main').getByRole('link', { name: 'Entrar' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Denunciar|Apagar/ })).toHaveCount(0);
  const refused = await post(page, { text: 'oi' });
  expect([refused.status(), await refused.json()]).toEqual([401, { problem: 'signIn' }]);

  const dialog = page.getByRole('dialog', { name: 'Entrar' });
  await send(page).click();
  await expect(page.getByText('Escreva alguma coisa antes de enviar.')).toBeVisible();
  await expect(dialog).toHaveCount(0);
  await field(page).fill('Também gostei');
  await send(page).click();
  await expect(dialog.getByRole('heading')).toBeFocused();
  // Desistir mantém o texto e devolve o foco.
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(send(page)).toBeFocused();
  await expect(field(page)).toHaveValue('Também gostei');

  await send(page).click();
  await dialog.getByLabel('E-mail').fill(email);
  await dialog.getByLabel('Senha').fill('senha-errada');
  await dialog.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(dialog.getByText('E-mail ou senha não conferem.')).toBeVisible();
  await dialog.getByLabel('Senha').fill(password);
  await dialog.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(items(page)).toHaveText([/Também gostei/, /Adorei/]);
  await expect(dialog).toHaveCount(0);
  await expect(field(page)).toHaveValue('');
  await expect(page).toHaveURL(`/pt-BR/manga/${series}`);
  await expect(page.getByRole('link', { name: 'Sua conta, Bia' })).toBeVisible();
  await expect(items(page).getByRole('button', { name: 'Apagar' })).toHaveCount(2);
});

test('no capítulo, o visitante se cadastra na janela, e o texto resiste a sair da página', async ({ page }) => {
  await openTalk(page, 2);
  await field(page).fill('Que final!');
  await page.getByLabel('Contém spoiler').check();
  await send(page).click();
  await page.getByRole('dialog').getByRole('link', { name: 'Esqueci minha senha' }).click();
  await expect(page).toHaveURL(/recuperar-senha/);
  await openTalk(page, 2);
  await expect(field(page)).toHaveValue('Que final!');
  await expect(page.getByLabel('Contém spoiler')).toBeChecked();

  await send(page).click();
  await page.getByRole('button', { name: 'Cadastre-se' }).click();
  const dialog = page.getByRole('dialog', { name: 'Criar conta' });
  await expect(dialog.getByRole('heading')).toBeFocused();
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((v) => v.id)).toEqual([]);
  }
  await dialog.getByLabel('Nome').fill('Caio');
  await dialog.getByLabel('E-mail').fill(newEmail());
  await dialog.getByLabel('Senha').fill(password);
  await dialog.getByRole('button', { name: 'Criar conta' }).click();
  await expect(items(page)).toHaveCount(1);
  await expect(items(page)).toContainText('Caio');
  await expect(page).toHaveURL(`/pt-BR/manga/${series}/2`);
  await openTalk(page, 2);
  await expect(field(page)).toHaveValue('');
});

test('só o autor ou o administrador apaga', async ({ page, browser }) => {
  await signUp(page, newEmail());
  await openManga(page);
  await field(page).fill('Escrevi no lugar errado');
  await send(page).click();
  await expect(items(page)).toHaveCount(1);
  const { id } = await (await post(page, { text: 'Fica' })).json();

  const other = await newPage(browser);
  await signUp(other, newEmail());
  expect((await other.request.delete(`/api/comentarios/${id}`)).status()).toBe(403);
  await other.context().close();

  await items(page).getByRole('button', { name: 'Apagar' }).click();
  await expect(items(page)).toHaveCount(0);
  await page.reload();
  await expect(items(page)).toHaveText([/Fica/]);

  const admin = await newPage(browser);
  await signUpAdmin(admin);
  await openManga(admin);
  await admin.getByRole('button', { name: 'Apagar' }).click();
  await expect(admin.getByText('Ainda não há comentários.')).toBeVisible();
  expect((await admin.request.delete(`/api/comentarios/${id}`)).status()).toBe(404);
  await admin.context().close();
});

test('o texto aparece como foi escrito, e textos inválidos são recusados', async ({ page }) => {
  await signUp(page, newEmail());
  await openManga(page);
  await send(page).click();
  await expect(page.getByText('Escreva alguma coisa antes de enviar.')).toBeVisible();
  const html = '<img src=x onerror="document.title=1"> <b>oi</b>';
  await field(page).fill(html);
  await send(page).click();
  await expect(items(page).getByText(html)).toBeVisible();
  await expect(page.getByText('Escreva alguma coisa antes de enviar.')).toHaveCount(0);
  for (const [data, status, problem] of [
    [{ text: ' \n ' }, 400, 'empty'],
    [{ text: 'a'.repeat(2001) }, 400, 'tooLong'],
    [{ text: 'oi', number: 99 }, 404, 'missing'],
    [{ text: 'oi', series: 'x' }, 404, 'missing'],
  ] as const) {
    const refused = await post(page, data);
    expect([refused.status(), await refused.json()]).toEqual([status, { problem }]);
  }
});

test('o sexto comentário em um minuto é recusado, e o texto continua no campo', async ({ page }) => {
  await signUp(page, newEmail());
  // Enviar tudo ao mesmo tempo ou apagar não aumenta o limite.
  const sent = await Promise.all(Array.from({ length: 6 }, (_, index) => post(page, { text: `Fala ${index}` })));
  expect(sent.map((response) => response.status()).sort()).toEqual([201, 201, 201, 201, 201, 429]);
  const first = sent.find((response) => response.ok());
  await page.request.delete(`/api/comentarios/${(await first?.json()).id}`);
  await openManga(page);
  await expect(items(page)).toHaveCount(4);
  await field(page).fill('Mais uma');
  await send(page).click();
  await expect(page.getByText('Você enviou muitos comentários.')).toBeVisible();
  await expect(field(page)).toHaveValue('Mais uma');
  await expect(items(page)).toHaveCount(4);
});

test('denunciar duas vezes guarda um registro', async ({ page, browser }) => {
  const author = await newPage(browser);
  await signUp(author, newEmail());
  const { id } = await (await post(author, { text: 'Propaganda' })).json();
  expect((await author.request.post(`/api/comentarios/${id}/denuncia`)).status()).toBe(403);
  await author.context().close();
  expect((await page.request.post(`/api/comentarios/${id}/denuncia`)).status()).toBe(401);

  await signUp(page, newEmail());
  await openManga(page);
  await page.getByRole('button', { name: 'Denunciar' }).click();
  await expect(page.getByText('Denúncia recebida.')).toBeFocused();
  await expect(page.getByRole('button', { name: 'Denunciar' })).toHaveCount(0);
  await page.reload();
  await expect(page.getByText('Denúncia recebida.')).toBeVisible();
  expect((await page.request.post(`/api/comentarios/${id}/denuncia`)).status()).toBe(200);
  const db = new pg.Client({ connectionString: databaseUrl });
  await db.connect();
  const { rows } = await db.query('select 1 from comment_reports where comment_id = $1', [id]);
  await db.end();
  expect(rows).toHaveLength(1);
});

test('a lista longa vem em partes, sem repetir', async ({ page, browser }) => {
  for (let person = 0; person < 5; person++) {
    const member = await newPage(browser);
    await signUp(member, newEmail());
    for (let index = 0; index < 5; index++) await post(member, { text: `Fala ${person}${index}` });
    await member.context().close();
  }
  await openManga(page);
  await expect(page.getByRole('heading', { name: 'Comentários (25)' })).toBeVisible();
  await expect(items(page)).toHaveCount(20);
  await page.getByRole('button', { name: 'Ver mais comentários' }).click();
  await expect(items(page)).toHaveCount(25);
  await expect(items(page).last()).toContainText('Fala 00');
  await expect(items(page).nth(20)).toBeFocused();
  await expect(page.getByRole('button', { name: 'Ver mais comentários' })).toHaveCount(0);
  // Voltar para a aba não recomeça a lista. A sessão só é conferida de novo depois de 5 segundos.
  await page.waitForTimeout(5500);
  const session = page.waitForResponse('**/api/auth/get-session*');
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await session;
  await expect(field(page)).toBeVisible();
  await expect(items(page)).toHaveCount(25);
});

test('o fim do capítulo abre os comentários, sem falhas de acessibilidade', async ({ page }) => {
  await signUp(page, newEmail());
  await post(page, { text: 'Que final', number: 1 });
  await post(page, { text: 'Escondido', number: 1, spoiler: true });
  await post(page, { text: 'Obra linda' });
  for (const theme of ['Claro', 'Escuro']) {
    await page.goto('/pt-BR/conta');
    await page.getByRole('radio', { name: theme }).click();
    for (const width of [390, 1280]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(`/pt-BR/manga/${series}/1`);
      for (const step of [1, 2]) {
        await page.getByRole('button', { name: 'Próxima', exact: true }).click();
        await expect(page.getByText(step === 1 ? '2 / 2' : 'Fim do capítulo 1')).toBeVisible();
      }
      await page.getByRole('button', { name: 'Comentar o capítulo 1' }).click();
      await expect(page.getByRole('complementary', { name: 'Comentários do capítulo 1' })).toBeFocused();
      await expect(page.getByText('Que final')).toBeVisible();
      for (const path of ['leitor', 'obra']) {
        if (path === 'obra') await openManga(page);
        await expect(items(page).first()).toBeVisible();
        const { violations } = await new AxeBuilder({ page }).analyze();
        expect(violations.map(({ id }) => `${path} ${theme} ${width} ${id}`)).toEqual([]);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
      }
    }
  }
});
