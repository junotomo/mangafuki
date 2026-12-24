import { existsSync, readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { outbox } from '../playwright.config';

const password = 'senha-de-teste-1';
let count = 0;
const newEmail = () => `leitor-${Date.now()}-${count++}@exemplo.test`;

// Cada teste usa um endereço de rede próprio, porque o site limita as tentativas por endereço.
test.beforeEach(async ({ context }, info) => {
  const n = Date.now() % 60_000;
  await context.setExtraHTTPHeaders({
    'x-forwarded-for': `10.${info.retry + 1}.${n >> 8}.${(n & 255) || 1}`,
  });
});

async function signUp(page: Page, email: string, name = 'Bia') {
  await page.goto('/pt-BR/criar-conta');
  await page.getByLabel('Nome').fill(name);
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha').fill(password);
  await page.getByRole('button', { name: 'Criar conta' }).click();
  await expect(page).toHaveURL('/pt-BR');
}

async function signIn(page: Page, email: string, secret: string) {
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha').fill(secret);
  await page.getByRole('button', { name: 'Entrar' }).click();
}

const mailsTo = (email: string): { subject: string; text: string }[] =>
  existsSync(outbox)
    ? readFileSync(outbox, 'utf8')
        .split('\n')
        .filter(Boolean)
        .map((line) => JSON.parse(line))
        .filter((mail) => mail.to === email)
    : [];

test('cria a conta, sai e entra de novo na página de origem', async ({ page, context }) => {
  const email = newEmail();
  await signUp(page, email);
  await page.getByRole('link', { name: 'Sua conta, Bia' }).click();
  const oldCookies = await context.cookies();
  await page.getByRole('button', { name: 'Sair' }).click();
  await expect(page).toHaveURL('/pt-BR/entrar');

  // A sessão antiga também deixa de valer no servidor.
  await context.addCookies(oldCookies);
  expect(await (await page.request.get('/api/auth/get-session')).json()).toBeNull();

  await page.goto('/pt-BR/conta');
  await page.getByRole('main').getByRole('link', { name: 'Entrar' }).click();
  await signIn(page, email, password);
  await expect(page).toHaveURL('/pt-BR/conta');
  await expect(page.getByRole('button', { name: 'Sair' })).toBeVisible();
});

test('senha errada e e-mail desconhecido mostram a mesma mensagem', async ({ page }) => {
  const email = newEmail();
  await signUp(page, email);
  await page.context().clearCookies();
  for (const [who, secret] of [
    [email, 'outra-senha-1'],
    [newEmail(), password],
  ] as const) {
    await page.goto('/pt-BR/entrar');
    await signIn(page, who, secret);
    await expect(page.getByText('E-mail ou senha não conferem.')).toBeVisible();
  }
});

test('os campos explicam o que falta', async ({ page }) => {
  await page.goto('/pt-BR/criar-conta');
  await page.getByLabel('E-mail').fill('sem-arroba');
  await page.getByLabel('Senha').fill('curta');
  await page.getByRole('button', { name: 'Criar conta' }).click();
  await expect(page.getByText('Preencha este campo.')).toBeVisible();
  await expect(page.getByText('Confira o e-mail.')).toBeVisible();
  await expect(page.getByText('Use pelo menos 8 caracteres.')).toBeVisible();
  await expect(page.getByLabel('Nome')).toBeFocused();
});

test('e-mail já usado não cria outra conta', async ({ page }) => {
  const email = newEmail();
  await signUp(page, email);
  await page.context().clearCookies();
  await page.goto('/pt-BR/criar-conta');
  await page.getByLabel('Nome').fill('Teo');
  await page.getByLabel('E-mail').fill(email.toUpperCase());
  await page.getByLabel('Senha').fill(password);
  await page.getByRole('button', { name: 'Criar conta' }).click();
  await expect(page.getByText('Já existe uma conta com este e-mail.')).toBeVisible();
});

test('recupera a senha com um link de uso único', async ({ page, browser }) => {
  const email = newEmail();
  await signUp(page, email);

  // Outro aparelho, sem conta aberta, pede a senha nova.
  const other = await browser.newPage({ extraHTTPHeaders: { 'x-forwarded-for': '10.9.9.9' } });
  const unknown = newEmail();
  for (const address of [unknown, email]) {
    await other.goto('/es/recuperar-senha');
    await other.getByLabel('Correo electrónico').fill(address);
    await other.getByRole('button', { name: 'Enviar enlace' }).click();
    await expect(other.getByText('Si existe una cuenta con ese correo')).toBeVisible();
  }
  await expect.poll(() => mailsTo(email).length).toBe(1);
  expect(mailsTo(unknown)).toEqual([]);
  const [mail] = mailsTo(email);
  expect(mail?.subject).toBe('Crea una nueva contraseña en MangaFuki');
  const link = mail?.text.match(/http\S+/)?.[0] ?? '';

  await other.goto(link);
  await expect(other).toHaveURL(/\/es\/nova-senha\?token=/);
  const usedUrl = other.url();
  await other.getByLabel('Contraseña').fill('senha-nova-22');
  await other.getByRole('button', { name: 'Guardar contraseña' }).click();
  await expect(other.getByText('Contraseña cambiada.')).toBeVisible();

  await other.goto(usedUrl);
  await other.getByLabel('Contraseña').fill('senha-nova-33');
  await other.getByRole('button', { name: 'Guardar contraseña' }).click();
  await expect(other.getByText('Este enlace caducó o ya se usó.')).toBeVisible();
  await other.goto(link);
  await expect(other.getByText('Este enlace caducó o ya se usó.')).toBeVisible();

  // O primeiro aparelho saiu da conta, e só a senha nova entra.
  await page.goto('/pt-BR/entrar');
  expect(await (await page.request.get('/api/auth/get-session')).json()).toBeNull();
  await signIn(page, email, password);
  await expect(page.getByText('E-mail ou senha não conferem.')).toBeVisible();
  await signIn(page, email, 'senha-nova-22');
  await expect(page).toHaveURL('/pt-BR');
  await other.close();
});

test('muitas tentativas seguidas são recusadas', async ({ request }) => {
  const statuses: number[] = [];
  for (let i = 0; i < 6; i++) {
    const response = await request.post('/api/auth/sign-in/email', {
      data: { email: 'ninguem@exemplo.test', password },
      headers: { 'x-forwarded-for': '10.8.8.8' },
    });
    statuses.push(response.status());
  }
  expect(statuses[0]).toBe(401);
  expect(statuses.at(-1)).toBe(429);
});

test('a API recusa nome vazio e nome longo demais', async ({ request }) => {
  for (const name of ['  ', 'a'.repeat(41)]) {
    const response = await request.post('/api/auth/sign-up/email', {
      data: { name, email: newEmail(), password },
      headers: { 'x-forwarded-for': `10.7.7.${name.length}` },
    });
    expect(response.status()).toBe(400);
  }
});

test('um link de fora não muda o destino depois de entrar', async ({ page }) => {
  const email = newEmail();
  await signUp(page, email);
  await page.context().clearCookies();
  await page.goto('/pt-BR/entrar?voltar=//mau.example');
  await signIn(page, email, password);
  await expect(page).toHaveURL('/pt-BR');
});

test('sem as credenciais do Google, o botão não aparece', async ({ page }) => {
  await page.goto('/pt-BR/entrar');
  await expect(page.getByRole('button', { name: 'Entrar' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Continuar com Google' })).toHaveCount(0);
});

for (const colorTheme of ['dark', 'light']) {
  test(`telas de conta sem falhas de acessibilidade: ${colorTheme}`, async ({ page }) => {
    await page.addInitScript((theme) => localStorage.setItem('mf-theme', JSON.stringify({ theme })), colorTheme);
    for (const width of [390, 1280]) {
      await page.setViewportSize({ width, height: 844 });
      for (const path of ['entrar', 'criar-conta', 'recuperar-senha', 'nova-senha', 'nova-senha?token=x']) {
        await page.goto(`/en/${path}`);
        const { violations } = await new AxeBuilder({ page }).analyze();
        expect(violations.map((v) => `${path}: ${v.id}`)).toEqual([]);
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
        ).toBeLessThanOrEqual(0);
      }
    }
  });
}
