import { randomInt, randomUUID } from 'node:crypto';
import { type BrowserContext, expect, type Page } from '@playwright/test';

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
