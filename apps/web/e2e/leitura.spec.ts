import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import pg from 'pg';
import { databaseUrl } from '../playwright.config';
import { createSeries, image, sendChapter, signUp, newEmail, signUpAdmin, useOwnAddress } from './helpers';
import { zip } from './zip';

test.beforeEach(({ context }) => useOwnAddress(context));

/** Capítulo com páginas lisas. A largura diz qual página e qual idioma está na tela. */
async function pagesOf(...widths: number[]) {
  const files = await Promise.all(widths.map(async (width, index) => [`${index}.png`, await image(width)]));
  return zip(Object.fromEntries(files));
}

const english = () => pagesOf(101, 102, 103);
const japanese = () => pagesOf(201, 202, 203);

let series: string;

/** Capítulos 1 e 2 nos dois idiomas, 2.5 só em inglês, e 3 e 4 só em japonês. */
test.beforeAll(async ({ browser }) => {
  const context = await browser.newContext();
  await useOwnAddress(context);
  const page = await context.newPage();
  await signUpAdmin(page);
  series = (await (await createSeries(page.request, 'Depois do último trem')).json()).id;
  const chapters: [string, string, Buffer][] = [
    ['1', 'ja', await japanese()],
    ['1', 'en', await english()],
    ['2', 'ja', await japanese()],
    ['2', 'en', await english()],
    ['2.5', 'en', await english()],
    ['3', 'ja', await japanese()],
    ['4', 'ja', await japanese()],
  ];
  for (const [number, language, file] of chapters) {
    const response = await sendChapter(page.request, { series, number, language }, file);
    expect(response.status()).toBe(201);
  }
  await context.close();
});

const open = (page: Page, chapter: string) => page.goto(`/pt-BR/manga/${series}/${chapter}`);

/** Confere a página pelo tamanho real da imagem que carregou. */
const expectPage = (page: Page, width: number) =>
  expect
    .poll(() => page.locator('main img').evaluateAll((all) => all.map((i) => (i as HTMLImageElement).naturalWidth)))
    .toEqual([width]);

const setTheme = (page: Page, prefs: { theme?: 'light' | 'dark'; manualUntil?: number }) =>
  page.evaluate((value) => localStorage.setItem('mf-theme', JSON.stringify(value)), {
    theme: 'light',
    auto: true,
    lightFrom: '07:00',
    darkFrom: '18:00',
    manualUntil: null,
    ...prefs,
  });

test('a página do mangá mostra selos, contagens e filtros', async ({ page }) => {
  await page.goto('/pt-BR');
  await page.getByRole('heading', { name: 'Depois do último trem' }).first().getByRole('link').click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Depois do último trem');
  await expect(page.getByText('English', { exact: true })).toBeVisible();
  await expect(page.getByText('Japanese', { exact: true })).toBeVisible();

  const rows = page.getByRole('link', { name: /^Capítulo/ });
  await page.goto(`/pt-BR/manga/${series}`);
  await expect(rows).toHaveText([/^Capítulo 4.*Raw$/, /^Capítulo 3.*Raw$/, /^Capítulo 2,5.*Translated$/, /^Capítulo 2.*Translated$/, /^Capítulo 1.*Translated$/]);
  await expect(page.getByRole('radio', { name: 'Translated (3)' })).toBeVisible();
  await page.getByRole('radio', { name: 'Raw (2)' }).click();
  await expect(rows).toHaveText([/^Capítulo 4/, /^Capítulo 3/]);
  await page.getByRole('button', { name: 'Mais novos primeiro' }).click();
  await expect(rows).toHaveText([/^Capítulo 3/, /^Capítulo 4/]);

  expect((await page.goto('/pt-BR/manga/nada'))?.status()).toBe(404);
  expect((await open(page, '99'))?.status()).toBe(404);
  await expect(page.getByRole('link', { name: 'Ir para o Início' })).toBeVisible();
});

test('lê do capítulo 1 ao 2 só com o teclado e troca para Japanese na página 2', async ({ page }) => {
  await open(page, '1');
  await expectPage(page, 101);
  await page.keyboard.press('ArrowLeft');
  await expectPage(page, 102);
  await page.keyboard.press('ArrowRight');
  await expectPage(page, 101);
  await page.keyboard.press('ArrowLeft');

  await page.getByRole('radio', { name: 'English' }).focus();
  // O grupo só escolhe com a tecla ainda apertada, como em um toque de verdade.
  await page.keyboard.press('ArrowLeft', { delay: 50 });
  await expect(page.getByRole('radio', { name: 'Japanese' })).toBeChecked();
  await expectPage(page, 202);

  await page.getByRole('button', { name: 'Próxima', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expectPage(page, 203);
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByText('Fim do capítulo 1')).toBeVisible();
  const next = page.getByRole('link', { name: 'Ler capítulo 2' });
  await expect(next).toBeVisible();
  await next.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(new RegExp(`/manga/${series}/2$`));
  // O idioma escolhido continua, e o capítulo começa na primeira página.
  await expectPage(page, 201);
  await page.reload();
  await expectPage(page, 201);
});

test('um quadrinho ocidental avança para a direita e mostra o crédito com a licença', async ({ page, browser }) => {
  const context = await browser.newContext();
  await useOwnAddress(context);
  const admin = await context.newPage();
  await signUpAdmin(admin);
  const { id } = await (await createSeries(admin.request, 'O gato e a chaleira')).json();
  expect((await sendChapter(admin.request, { series: id, language: 'en' }, await english())).status()).toBe(201);
  await context.close();
  const db = new pg.Client({ connectionString: databaseUrl });
  await db.connect();
  await db.query(
    `UPDATE series SET left_to_right = true, credits = 'Arte: Lia', source_url = 'https://exemplo.test/obra',
     license_url = 'https://exemplo.test/licenca' WHERE id = $1`,
    [id],
  );
  await db.end();

  await page.goto(`/pt-BR/manga/${id}`);
  await expect(page.getByText('Arte: Lia')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Fonte' })).toHaveAttribute('href', 'https://exemplo.test/obra');
  await expect(page.getByRole('link', { name: 'Licença' })).toHaveAttribute('href', 'https://exemplo.test/licenca');
  await expect(page.getByText('1 capítulo, lido da esquerda para a direita')).toBeVisible();

  await page.goto(`/pt-BR/manga/${id}/1`);
  await expectPage(page, 101);
  await page.keyboard.press('ArrowRight');
  await expectPage(page, 102);
  await page.keyboard.press('ArrowLeft');
  await expectPage(page, 101);
  const next = await page.getByRole('button', { name: 'Próxima', exact: true }).boundingBox();
  const previous = await page.getByRole('button', { name: 'Anterior', exact: true }).boundingBox();
  expect(next?.x).toBeGreaterThan(previous?.x ?? Infinity);
});

test('um capítulo sem o idioma preferido abre no que existe', async ({ page }) => {
  await open(page, '3');
  await expectPage(page, 201);
  await expect(page.getByRole('radio', { name: 'Japanese' })).toBeChecked();
  await expect(page.getByRole('radio', { name: 'English' })).toHaveCount(0);
  // Abrir em japonês por falta de opção não muda a preferência.
  await open(page, '2');
  await expectPage(page, 101);
  await open(page, '2.5');
  await expectPage(page, 101);
});

test('o último capítulo não oferece um próximo', async ({ page }) => {
  await open(page, '4');
  await expectPage(page, 201);
  for (let turn = 0; turn < 3; turn++) await page.keyboard.press('ArrowLeft');
  await expect(page.getByText('Este é o último capítulo por enquanto.')).toBeVisible();
  await expect(page.getByRole('link', { name: /Ler capítulo|Próximo capítulo/ })).toHaveCount(0);
  await page.getByRole('link', { name: 'Ver todos os capítulos' }).click();
  await expect(page).toHaveURL(`/pt-BR/manga/${series}`);
});

test('a rolagem mostra o capítulo inteiro e continua escolhida', async ({ page }) => {
  await open(page, '1');
  await page.getByRole('radio', { name: 'Rolagem' }).click();
  await expect(page.locator('main img')).toHaveCount(3);
  await page.reload();
  await expect(page.locator('main img')).toHaveCount(3);
  await page.getByRole('link', { name: 'Ler capítulo 2' }).click();
  await expect(page).toHaveURL(/\/2$/);
  await expect(page.locator('main img')).toHaveCount(3);
});

test('na rolagem, as teclas rolam assim que o capítulo abre', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 300 });
  await open(page, '1');
  await page.getByRole('radio', { name: 'Rolagem' }).click();
  await open(page, '1');
  await expect(page.getByRole('main')).toBeFocused();
  await page.keyboard.press('PageDown');
  await expect.poll(() => page.getByRole('main').evaluate((main) => main.scrollTop)).toBeGreaterThan(0);
});

test('voltar no navegador mantém o último idioma e modo', async ({ page }) => {
  await open(page, '1');
  await page.getByRole('radio', { name: 'Japanese' }).click();
  await page.getByRole('radio', { name: 'Rolagem' }).click();
  await page.getByRole('link', { name: 'Próximo capítulo' }).click();
  await expect(page).toHaveURL(/\/2$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/1$/);
  await expect(page.getByRole('radio', { name: 'Japanese' })).toBeChecked();
  await expect(page.getByRole('radio', { name: 'Rolagem' })).toBeChecked();
});

test('a barra de páginas chega ao fim e volta para a última página', async ({ page }) => {
  await open(page, '1');
  const slider = page.getByRole('slider', { name: 'Ir para a página' });
  await slider.focus();
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await expectPage(page, 103);
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByText('Fim do capítulo 1')).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await expectPage(page, 103);
});

test('a medida não conta o tempo parado na página do mangá', async ({ page }) => {
  await page.goto(`/pt-BR/manga/${series}`);
  await page.waitForTimeout(3000);
  const sent = page.waitForRequest('**/api/medidas');
  await page.getByRole('link', { name: 'Ler cap. 1' }).click();
  expect((await sent).postDataJSON().firstPageMs).toBeLessThan(3000);
});

test('uma imagem que falha não trava a leitura', async ({ page }) => {
  let failures = 0;
  await open(page, '1');
  await expectPage(page, 101);
  await page.route('**/api/paginas/*', (route) => {
    failures += 1;
    return route.abort();
  });
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByText('Esta página não carregou.')).toBeVisible();
  expect(failures).toBeGreaterThan(0);
  // O aviso não fica preso atrás das áreas de toque.
  await page.unrouteAll();
  await page.getByRole('button', { name: 'Tentar de novo' }).click();
  await expectPage(page, 103);
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByText('Fim do capítulo 1')).toBeVisible();
});

test('registra uma medida por capítulo, sem dizer a obra', async ({ page }) => {
  const sent: (string | null)[] = [];
  page.on('request', (request) => {
    if (request.url().endsWith('/api/medidas')) sent.push(request.postData());
  });
  const answer = page.waitForResponse('**/api/medidas');
  await open(page, '1');
  expect((await answer).status()).toBe(204);
  await page.keyboard.press('ArrowLeft');
  await expectPage(page, 102);
  await page.getByRole('link', { name: 'Próximo capítulo' }).click();
  await expectPage(page, 101);
  await expect.poll(() => sent.length).toBe(2);
  for (const body of sent) {
    const data = JSON.parse(body ?? '');
    expect(Object.keys(data)).toEqual(['firstPageMs']);
    expect(data.firstPageMs).toBeGreaterThanOrEqual(0);
  }
  for (const data of [{ firstPageMs: '9' }, { firstPageMs: -1 }, {}]) {
    expect((await page.request.post('/api/medidas', { data })).status()).toBe(400);
  }
});

test('o idioma de leitura acompanha a conta em outro aparelho', async ({ page, browser }) => {
  const email = newEmail();
  await signUp(page, email);
  await open(page, '1');
  const saved = page.waitForResponse(
    (response) => response.url().endsWith('/api/preferencias') && response.request().method() === 'PATCH',
  );
  await page.getByRole('radio', { name: 'Japanese' }).click();
  expect((await saved).ok()).toBe(true);

  const other = await browser.newContext({ storageState: await page.context().storageState() });
  await other.clearCookies({ name: 'mf-leitura' });
  const second = await other.newPage();
  await open(second, '2');
  await expectPage(second, 201);
  // Um aparelho com uma escolha antiga também recebe a da conta.
  await other.addCookies([{ name: 'mf-leitura', value: 'en', domain: 'localhost', path: '/' }]);
  await open(second, '1');
  await expectPage(second, 201);
  // O idioma da interface não mudou junto.
  await expect(second).toHaveURL(/\/pt-BR\//);
  await other.close();
});

test('o tema não troca com o capítulo aberto', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-10T17:59:00-03:00') });
  await page.goto('/pt-BR');
  await setTheme(page, {});
  await open(page, '1');
  const html = page.locator('html');
  await expect(html).toHaveAttribute('data-theme', 'light');
  await page.clock.runFor(120_000);
  await page.keyboard.press('ArrowLeft');
  await expectPage(page, 102);
  await expect(html).toHaveAttribute('data-theme', 'light');
  await page.getByRole('link', { name: 'Próximo capítulo' }).click();
  await expect(page).toHaveURL(/\/2$/);
  await expect(html).toHaveAttribute('data-theme', 'light');
  await page.getByRole('link', { name: 'Voltar para o mangá' }).click();
  await expect(html).toHaveAttribute('data-theme', 'dark');
});

test('o Início retoma o último capítulo com um clique', async ({ page }) => {
  await page.goto('/pt-BR');
  await expect(page.getByRole('heading', { name: 'Últimos visitados' })).toHaveCount(0);
  await signUp(page, newEmail());
  await expect(page.getByRole('heading', { name: 'Últimos visitados' })).toHaveCount(0);
  for (const chapter of ['1', '4']) {
    const saved = page.waitForResponse('**/api/leituras');
    await open(page, chapter);
    expect((await saved).status()).toBe(201);
  }
  await page.getByRole('link', { name: 'Voltar para o mangá' }).click();
  await expect(page.getByRole('link', { name: 'Continuar: cap. 4' })).toBeVisible();
  await page.getByRole('link', { name: 'Início', exact: true }).first().click();
  await expect(page.getByRole('heading', { name: 'Últimos visitados' })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id }) => id)).toEqual([]);
  await page.getByRole('link', { name: 'Ler Depois do último trem, Cap. 4' }).click();
  await expect(page).toHaveURL(`/pt-BR/manga/${series}/4`);
  await expectPage(page, 201);

  const refuse = async (data: object) => (await page.request.post('/api/leituras', { data })).status();
  expect(await refuse({ series, number: 99 })).toBe(404);
  expect(await refuse({ series: 'x', number: 1 })).toBe(404);
  expect(await refuse({ series })).toBe(400);
});

test('voltar no navegador mostra a leitura nova, e sair esconde o histórico', async ({ page }) => {
  await signUp(page, newEmail());
  await page.goto('/pt-BR');
  await page.locator(`h3 a[href="/pt-BR/manga/${series}"]`).first().click();
  const refreshed = page.waitForResponse((response) => response.url().includes('/3?_rsc') && response.ok());
  const saved = page.waitForResponse('**/api/leituras');
  await page.getByRole('link', { name: /^Capítulo 3/ }).click();
  await saved;
  await refreshed;
  await expectPage(page, 201);
  await page.goBack();
  await expect(page.getByRole('link', { name: 'Continuar: cap. 3' })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('link', { name: 'Ler Depois do último trem, Cap. 3' })).toBeVisible();

  await page.getByRole('link', { name: 'Sua conta, Bia' }).click();
  await page.getByRole('button', { name: 'Sair' }).click();
  await expect(page).toHaveURL('/pt-BR');
  await expect(page.getByRole('heading', { name: 'Últimos visitados' })).toHaveCount(0);
  await page.goBack();
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Últimas atualizações' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Últimos visitados' })).toHaveCount(0);
});

test('leitor e página do mangá sem falhas de acessibilidade', async ({ page }) => {
  for (const theme of ['light', 'dark'] as const) {
    await page.goto('/pt-BR');
    await setTheme(page, { theme, manualUntil: 1e14 });
    for (const width of [390, 1280]) {
      await page.setViewportSize({ width, height: 844 });
      for (const path of ['', `/manga/${series}`, `/manga/${series}/1`]) {
        await page.goto(`/pt-BR${path}`);
        const { violations } = await new AxeBuilder({ page }).analyze();
        expect(violations.map((v) => `${path} ${width} ${theme} ${v.id}`)).toEqual([]);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
      }
    }
  }
});
