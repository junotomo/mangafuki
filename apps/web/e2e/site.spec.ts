import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

const html = (page: Page) => page.locator('html');
const themeButton = (page: Page) => page.getByRole('button', { name: 'Trocar tema claro ou escuro' });
const autoCheck = (page: Page) => page.getByRole('checkbox', { name: 'Trocar de tema pelo horário' });

/** Abre a Conta em um horário de São Paulo. */
async function openAccountAt(page: Page, time: string) {
  await page.clock.install({ time: new Date(`2026-12-10T${time}:00-03:00`) });
  await page.goto('/pt-BR/conta');
}

test.describe('idioma', () => {
  for (const [browser, path] of [
    ['en-US', '/en'],
    ['es-AR', '/es'],
    ['pt-PT', '/pt-BR'],
    ['fr-FR', '/pt-BR'],
  ] as const) {
    test(`navegador em ${browser} abre em ${path}`, async ({ request }) => {
      const response = await request.get('/', { headers: { 'accept-language': browser }, maxRedirects: 0 });
      expect(response.headers().location).toMatch(new RegExp(`${path}$`));
    });
  }

  test('trocar o idioma mantém a página e o tema', async ({ page }) => {
    await page.goto('/pt-BR/conta');
    await themeButton(page).click();
    await page.getByLabel('Idioma do site').selectOption('en');
    await expect(page).toHaveURL('/en/conta');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Account');
    await expect(html(page)).toHaveAttribute('lang', 'en');
    await expect(html(page)).toHaveAttribute('data-theme', 'light');
    await page.goto('/');
    await expect(page).toHaveURL('/en');
  });

  test('endereço desconhecido responde 404 no idioma da pessoa', async ({ page }) => {
    const response = await page.goto('/es/nada');
    expect(response?.status()).toBe(404);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Página no encontrada');
  });
});

test('arquivo que não existe responde 404', async ({ request }) => {
  expect((await request.get('/nada.txt')).status()).toBe(404);
});

test.describe('tema', () => {
  test('o botão troca o tema e a escolha continua ao recarregar', async ({ page }) => {
    await page.goto('/pt-BR');
    await themeButton(page).click();
    await expect(html(page)).toHaveAttribute('data-theme', 'light');
    await page.reload({ waitUntil: 'commit' });
    await expect(html(page)).toHaveAttribute('data-theme', 'light');
  });

  test('o tema guardado aparece antes de o site carregar o resto', async ({ page }) => {
    await page.goto('/pt-BR');
    await themeButton(page).click();
    await page.route('**/_next/**/*.js', (route) => route.abort());
    await page.reload();
    await expect(html(page)).toHaveAttribute('data-theme', 'light');
  });

  test('troca às 18h com a página aberta', async ({ page }) => {
    await openAccountAt(page, '17:59');
    await autoCheck(page).check();
    await expect(html(page)).toHaveAttribute('data-theme', 'light');
    await page.clock.runFor(61_000);
    await expect(html(page)).toHaveAttribute('data-theme', 'dark');
    await expect(page.getByRole('radio', { name: 'Escuro' })).toBeChecked();
  });

  test('a escolha à mão mostra até quando vale', async ({ page }) => {
    await openAccountAt(page, '10:00');
    await autoCheck(page).check();
    await themeButton(page).click();
    await expect(html(page)).toHaveAttribute('data-theme', 'dark');
    await expect(page.getByText('Sua escolha vale até 18:00.')).toBeVisible();
  });

  test('horários iguais mostram erro e não mudam o tema', async ({ page }) => {
    await openAccountAt(page, '10:00');
    await autoCheck(page).check();
    await page.getByLabel('Escuro a partir de').fill('07:00');
    await expect(page.getByText('Escolha dois horários diferentes.').first()).toBeVisible();
    await expect(html(page)).toHaveAttribute('data-theme', 'light');
    await page.getByLabel('Claro a partir de').fill('11:00');
    await expect(page.getByText('Escolha dois horários diferentes.')).toHaveCount(0);
    await expect(html(page)).toHaveAttribute('data-theme', 'dark');
  });
});

test('o teclado alcança o conteúdo e troca o tema', async ({ page }) => {
  await page.goto('/pt-BR/conta');
  const signIn = page.getByRole('main').getByRole('link', { name: 'Entrar' });
  await expect(signIn).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Pular para o conteúdo' })).toBeFocused();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await expect(signIn).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('radio', { name: 'Escuro' })).toBeFocused();
  await themeButton(page).focus();
  await page.keyboard.press('Enter');
  await expect(html(page)).toHaveAttribute('data-theme', 'light');
});

for (const theme of ['dark', 'light'] as const) {
  for (const width of [390, 1280]) {
    test(`sem falhas de acessibilidade: ${theme}, ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.addInitScript((value) => {
        const prefs = { theme: value, auto: true, lightFrom: '07:00', darkFrom: '18:00', manualUntil: 1e14 };
        localStorage.setItem('mf-theme', JSON.stringify(prefs));
      }, theme);
      for (const path of ['/pt-BR', '/en/conta', '/es/nada']) {
        await page.goto(path);
        await expect(html(page)).toHaveAttribute('data-theme', theme);
        const { violations } = await new AxeBuilder({ page }).analyze();
        expect(violations.map((v) => `${path}: ${v.id}`)).toEqual([]);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        expect(overflow).toBeLessThanOrEqual(0);
      }
    });
  }
}
