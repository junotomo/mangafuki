import { randomBytes } from 'node:crypto';
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import sharp from 'sharp';
import {
  chapterFile,
  createSeries,
  image,
  newEmail,
  sendChapter,
  signUp,
  signUpAdmin,
  upload,
  useOwnAddress,
} from './helpers';
import { zip } from './zip';

test.beforeEach(({ context }) => useOwnAddress(context));

const row = (page: Page, file: string) => page.getByRole('listitem', { name: file });

test('três arquivos, um deles danificado, viram dois capítulos e um motivo', async ({ page }) => {
  await signUpAdmin(page);
  await page.goto('/pt-BR');
  await page.getByRole('link', { name: 'Adicionar capítulos' }).click();
  await page.getByLabel('Arquivos dos capítulos').setInputFiles([
    upload('ultimo_trem_06.cbz', await chapterFile()),
    upload('ultimo_trem_07.cbz', Buffer.from('isto não é um zip')),
    upload('sem número.zip', await chapterFile()),
  ]);
  await expect(row(page, 'ultimo_trem_06.cbz').getByRole('textbox', { name: 'Número' })).toHaveValue('6');
  await expect(row(page, 'sem número.zip').getByText('Informe um número.')).toBeVisible();

  const title = `Mangá ${newEmail()}`;
  await page.getByLabel('Mangá', { exact: true }).selectOption('Novo mangá');
  await page.getByLabel('Título', { exact: true }).fill(title);
  await page.getByLabel('Capa').setInputFiles(upload('capa.png', await image(20)));
  const submit = page.getByRole('button', { name: 'Adicionar 3 capítulos' });
  await expect(submit).toBeDisabled();
  await row(page, 'sem número.zip').getByRole('textbox', { name: 'Número' }).fill('8,5');
  await expect(submit).toBeDisabled();
  await page.getByLabel('A obra é autorizada').check();
  await submit.click();

  await expect(row(page, 'ultimo_trem_06.cbz').getByText('Adicionado')).toBeVisible();
  await expect(row(page, 'sem número.zip').getByText('Adicionado')).toBeVisible();
  await expect(row(page, 'ultimo_trem_07.cbz').getByText('Não foi possível abrir o arquivo.')).toBeVisible();

  // O mangá continua na lista, e repetir um capítulo pede confirmação.
  await page.reload();
  await page.getByLabel('Mangá', { exact: true }).selectOption(title);
  await page.getByLabel('Arquivos dos capítulos').setInputFiles(upload('cap 6.cbz', await chapterFile()));
  await page.getByLabel('A obra é autorizada').check();
  const again = page.getByRole('button', { name: 'Adicionar 1 capítulo' });
  await expect(again).toBeDisabled();
  await page.getByLabel('Este capítulo já existe').check();
  await again.click();
  await expect(row(page, 'cap 6.cbz').getByText('Adicionado')).toBeVisible();
});

test('uma falha de rede permite tentar de novo', async ({ page }) => {
  await signUpAdmin(page);
  const { title } = await (await createSeries(page.request, `Mangá ${newEmail()}`)).json();
  await page.goto('/pt-BR/adicionar');
  await page.getByLabel('Mangá', { exact: true }).selectOption(title);
  await page.getByLabel('Arquivos dos capítulos').setInputFiles([
    upload('cap 1.cbz', await chapterFile()),
    upload('cap 2.cbz', await chapterFile()),
  ]);
  await page.getByLabel('A obra é autorizada').check();
  await page.route('**/api/capitulos?*number=2*', (route) => route.abort());
  await page.getByRole('button', { name: 'Adicionar 2 capítulos' }).click();
  await expect(row(page, 'cap 1.cbz').getByText('Adicionado')).toBeVisible();
  await expect(row(page, 'cap 2.cbz').getByText('O envio falhou.')).toBeVisible();
  await page.unrouteAll();
  await page.getByRole('button', { name: 'Adicionar 1 capítulo' }).click();
  await expect(row(page, 'cap 2.cbz').getByText('Adicionado')).toBeVisible();
});

test('a permissão de trocar páginas não passa para outro idioma', async ({ page }) => {
  await signUpAdmin(page);
  const { id: series, title } = await (await createSeries(page.request, `Mangá ${newEmail()}`)).json();
  for (const language of ['ja', 'en']) await sendChapter(page.request, { series, language }, await chapterFile());
  await page.goto('/pt-BR/adicionar');
  await page.getByLabel('Mangá', { exact: true }).selectOption(title);
  await page.getByLabel('Arquivos dos capítulos').setInputFiles(upload('cap 1.cbz', await chapterFile()));
  await page.getByLabel('A obra é autorizada').check();
  const replace = page.getByLabel('Este capítulo já existe');
  await replace.check();
  await page.getByRole('radio', { name: 'English' }).click();
  await expect(replace).not.toBeChecked();
  await expect(page.getByRole('button', { name: 'Adicionar 1 capítulo' })).toBeDisabled();
});

test('sessão encerrada no meio do envio explica e aceita nova tentativa', async ({ page, context }) => {
  await signUpAdmin(page);
  const { title } = await (await createSeries(page.request, `Mangá ${newEmail()}`)).json();
  await page.goto('/pt-BR/adicionar');
  await page.getByLabel('Mangá', { exact: true }).selectOption(title);
  await page.getByLabel('Arquivos dos capítulos').setInputFiles(upload('cap 1.cbz', await chapterFile()));
  await page.getByLabel('A obra é autorizada').check();
  const session = await context.cookies();
  await context.clearCookies();
  const submit = page.getByRole('button', { name: 'Adicionar 1 capítulo' });
  await submit.click();
  await expect(row(page, 'cap 1.cbz').getByText('Sua sessão terminou.')).toBeVisible();
  await context.addCookies(session);
  await submit.click();
  await expect(row(page, 'cap 1.cbz').getByText('Adicionado')).toBeVisible();
});

test('as páginas abrem sem conta, na ordem e sem alteração', async ({ page, playwright, baseURL }) => {
  await signUpAdmin(page);
  const created = await createSeries(page.request, 'Ordem');
  expect(created.status()).toBe(201);
  const { id: series } = await created.json();
  const files = {
    'cap/10.webp': await image(30, 'webp'),
    'cap/2.jpg': await image(22, 'jpeg'),
    'cap/1.png': await image(21),
    'cap/leia.txt': Buffer.from('oi'),
  };
  const response = await sendChapter(page.request, { series }, zip(files));
  expect(response.status()).toBe(201);
  const { state, pages } = await response.json();
  expect(state).toBe('raw');

  const visitor = await playwright.request.newContext({ baseURL });
  const expected = [
    ['image/png', files['cap/1.png']],
    ['image/jpeg', files['cap/2.jpg']],
    ['image/webp', files['cap/10.webp']],
  ] as const;
  expect(pages).toHaveLength(expected.length);
  for (const [index, [type, bytes]] of expected.entries()) {
    const file = await visitor.get(`/api/paginas/${pages[index]}`);
    expect(file.headers()['content-type']).toBe(type);
    expect((await file.body()).equals(bytes)).toBe(true);
  }
  expect((await visitor.get(`/api/capas/${series}`)).status()).toBe(200);
  for (const id of ['x', series]) {
    expect((await visitor.get(`/api/paginas/${id}`)).status()).toBe(404);
  }
  await visitor.dispose();
});

test('inglês muda o capítulo para Translated, e trocar páginas apaga as antigas', async ({ page }) => {
  await signUpAdmin(page);
  const { id: series } = await (await createSeries(page.request, 'Idiomas')).json();
  const file = await chapterFile();
  const first = await (await sendChapter(page.request, { series }, file)).json();
  const english = await (await sendChapter(page.request, { series, language: 'en' }, file)).json();
  expect(english).toMatchObject({ id: first.id, state: 'translated' });

  const repeated = await sendChapter(page.request, { series }, file);
  expect([repeated.status(), await repeated.json()]).toEqual([409, { problem: 'exists' }]);
  expect((await page.request.get(`/api/paginas/${first.pages[0]}`)).status()).toBe(200);

  // Uma troca que falha mantém as páginas atuais.
  const broken = await sendChapter(page.request, { series, replace: 'yes' }, file.subarray(0, 60));
  expect(broken.status()).toBe(400);
  expect((await page.request.get(`/api/paginas/${first.pages[0]}`)).status()).toBe(200);

  const replaced = await sendChapter(page.request, { series, replace: 'yes' }, file);
  expect(await replaced.json()).toMatchObject({ id: first.id, state: 'translated' });
  expect((await page.request.get(`/api/paginas/${first.pages[0]}`)).status()).toBe(404);
});

test('um arquivo com mais de 10 MB chega inteiro', async ({ page }) => {
  await signUpAdmin(page);
  const { id: series } = await (await createSeries(page.request, 'Grande')).json();
  const side = 1500;
  const noise = await sharp(randomBytes(side * side * 3), { raw: { width: side, height: side, channels: 3 } })
    .png({ compressionLevel: 0 })
    .toBuffer();
  const response = await sendChapter(page.request, { series }, zip({ '1.png': noise, '2.png': noise }));
  expect(response.status()).toBe(201);
  const { pages } = await response.json();
  const last = await page.request.get(`/api/paginas/${pages[1]}`);
  expect((await last.body()).equals(noise)).toBe(true);
});

test('a API explica por que recusou um envio', async ({ page }) => {
  await signUpAdmin(page);
  const { id: series } = await (await createSeries(page.request, 'Recusas')).json();
  const good = await chapterFile();
  const cut = await image(500, 'jpeg');
  const brokenIndex = Buffer.from(good);
  brokenIndex[good.indexOf('PK\x01\x02')] = 0;
  const cases: [Record<string, string>, Buffer, number, string][] = [
    [{ rights: 'no' }, good, 403, 'noRights'],
    [{ number: 'x' }, good, 400, 'badRequest'],
    [{ language: 'fr' }, good, 400, 'badRequest'],
    [{ series: '019b0000-0000-7000-8000-000000000000' }, good, 404, 'noSeries'],
    [{}, Buffer.from('nada'), 400, 'corrupt'],
    [{}, zip({ '../1.png': await image(21) }), 400, 'corrupt'],
    [{}, zip({ '/cap/1.png': await image(21) }), 400, 'corrupt'],
    [{}, brokenIndex, 400, 'corrupt'],
    [{}, zip({ 'leia.txt': Buffer.from('oi') }), 400, 'noImages'],
    [{}, zip({ '1.jpg': Buffer.from('<svg/>') }), 400, 'badImage'],
    [{}, zip({ '1.jpg': cut.subarray(0, cut.length - 40) }), 400, 'badImage'],
  ];
  for (const [params, data, status, problem] of cases) {
    const response = await sendChapter(page.request, { series, ...params }, data);
    expect([response.status(), await response.json()]).toEqual([status, { problem }]);
  }
  expect((await createSeries(page.request, 'Sem direito', 'no')).status()).toBe(403);
  // Nenhuma tentativa recusada deixou o capítulo 1 para trás.
  expect((await sendChapter(page.request, { series }, good)).status()).toBe(201);
});

test('só o administrador adiciona', async ({ page, playwright, baseURL }) => {
  const visitor = await playwright.request.newContext({ baseURL });
  expect((await createSeries(visitor, 'Visitante')).status()).toBe(401);
  await visitor.dispose();

  await signUp(page, newEmail());
  await expect(page.getByRole('link', { name: 'Sua conta, Bia' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Adicionar capítulos' })).toHaveCount(0);
  expect((await page.goto('/pt-BR/adicionar'))?.status()).toBe(404);

  // Ninguém muda o próprio papel pela API.
  await page.request.post('/api/auth/update-user', { data: { role: 'admin', name: 'Bia' } });
  await page.request.post('/api/auth/sign-up/email', {
    data: { name: 'Eva', email: newEmail(), password: 'senha-de-teste-1', role: 'admin' },
  });
  expect((await createSeries(page.request, 'Leitora')).status()).toBe(403);
  const chapter = await sendChapter(page.request, { series: 'x' }, await chapterFile());
  expect(chapter.status()).toBe(403);
  expect((await page.request.get('/api/referencias?q=rain')).status()).toBe(403);
  const cover = '/api/referencias/0f3b1c1e-1111-4222-8333-444455556666/capa.jpg';
  expect((await page.request.get(cover)).status()).toBe(404);
});

test('uma capa grande demais é recusada antes do envio', async ({ page }) => {
  await signUpAdmin(page);
  await page.goto('/pt-BR/adicionar');
  await page.getByLabel('Mangá', { exact: true }).selectOption('Novo mangá');
  await page.getByLabel('Arquivos dos capítulos').setInputFiles(upload('cap 1.cbz', await chapterFile()));
  await page.getByLabel('Título', { exact: true }).last().fill('Capa enorme');
  await page.getByLabel('Capa').setInputFiles({
    name: 'capa.png',
    mimeType: 'image/png',
    buffer: Buffer.alloc(4 * 1024 * 1024 + 1),
  });
  await page.getByLabel('A obra é autorizada').check();
  await page.getByRole('button', { name: 'Adicionar 1 capítulo' }).click();
  await expect(page.getByText('O arquivo é grande demais.')).toBeVisible();
});

test('a busca preenche o mangá, e os dados aparecem para os leitores', async ({ page }) => {
  await signUpAdmin(page);
  await page.goto('/pt-BR/adicionar');
  await page.getByLabel('Mangá', { exact: true }).selectOption('Novo mangá');
  await page.getByLabel('Arquivos dos capítulos').setInputFiles(upload('cap 1.cbz', await chapterFile()));
  const search = page.getByLabel('Buscar dados do mangá');
  await search.fill('nada');
  await search.press('Enter');
  await expect(page.getByText('Nenhum mangá com esse nome.')).toBeVisible();
  await search.fill('rain');
  await page.getByRole('button', { name: 'Buscar', exact: true }).last().click();
  await page.getByRole('button', { name: /The Rain Courier.*Mika Sato, 2009/ }).click();
  await expect(page.getByText('Dados de The Rain Courier preenchidos.')).toBeFocused();
  await expect(page.getByLabel('Título original')).toHaveValue('雨の配達人');
  await expect(page.getByLabel('Descrição')).toHaveValue(/^A courier walks through the rain\.\n\nchuva/);
  const preview = page.locator('img[src^="/api/referencias/"]');
  await expect(preview).toHaveJSProperty('naturalWidth', 512);
  // O que veio da busca continua editável.
  const title = `Chuva ${newEmail()}`;
  await page.getByLabel('Título', { exact: true }).last().fill(title);
  await page.getByText('3 gêneros escolhidos').click();
  await page.getByLabel('Drama').uncheck();
  await page.getByLabel('A obra é autorizada').check();
  await page.getByRole('button', { name: 'Adicionar 1 capítulo' }).click();
  await expect(row(page, 'cap 1.cbz').getByText('Adicionado')).toBeVisible();

  const id = await page.getByLabel('Mangá', { exact: true }).inputValue();
  await page.goto(`/en/manga/${id}`);
  await expect(page.getByRole('definition')).toHaveText(['Mika Sato', 'Slice of life, Seinen']);
  await expect(page.getByRole('link', { name: 'Details from MangaDex.' })).toHaveAttribute(
    'href',
    'https://mangadex.org/title/0f3b1c1e-1111-4222-8333-444455556666',
  );
  const cover = await sharp(await (await page.request.get(`/api/capas/${id}`)).body()).metadata();
  expect(cover.width).toBe(512);
});

test('se a capa do MangaDex não abrir, um arquivo resolve', async ({ page }) => {
  await signUpAdmin(page);
  await page.goto('/pt-BR/adicionar');
  await page.getByLabel('Mangá', { exact: true }).selectOption('Novo mangá');
  await page.getByLabel('Arquivos dos capítulos').setInputFiles(upload('cap 1.cbz', await chapterFile()));
  await page.getByLabel('Buscar dados do mangá').fill('lost');
  await page.getByLabel('Buscar dados do mangá').press('Enter');
  await page.getByRole('button', { name: /The Lost Cover/ }).click();
  await page.getByLabel('A obra é autorizada').check();
  const submit = page.getByRole('button', { name: 'Adicionar 1 capítulo' });
  await submit.click();
  await expect(page.getByText('A capa do MangaDex não abriu.')).toBeVisible();
  await page.getByLabel('Usar outra capa').setInputFiles(upload('capa.png', await image(20)));
  await submit.click();
  await expect(row(page, 'cap 1.cbz').getByText('Adicionado')).toBeVisible();
});

test('os dados da busca podem ser retirados', async ({ page }) => {
  await signUpAdmin(page);
  await page.goto('/pt-BR/adicionar');
  await page.getByLabel('Mangá', { exact: true }).selectOption('Novo mangá');
  await page.getByLabel('Buscar dados do mangá').fill('rain');
  await page.getByLabel('Buscar dados do mangá').press('Enter');
  await page.getByRole('button', { name: /The Rain Courier/ }).click();
  const preview = page.locator('img[src^="/api/referencias/"]');
  await expect(preview).toBeVisible();
  // Um arquivo escolhido vale no lugar da capa encontrada.
  await page.getByLabel('Usar outra capa').setInputFiles(upload('capa.png', await image(20)));
  await expect(preview).toHaveCount(0);

  const title = page.getByLabel('Título', { exact: true });
  await title.fill('Meu título');
  await page.getByRole('button', { name: 'Tirar os dados do MangaDex' }).click();
  await expect(page.getByText('Dados do MangaDex retirados.')).toBeFocused();
  await expect(title).toHaveValue('Meu título');
  await expect(page.getByLabel('Autores')).toHaveValue('');
  await expect(page.locator('input[name^="mangadex"]')).toHaveCount(0);
});

test('sem o MangaDex, o mangá entra à mão', async ({ page }) => {
  await signUpAdmin(page);
  await page.goto('/pt-BR/adicionar');
  await page.getByLabel('Mangá', { exact: true }).selectOption('Novo mangá');
  await page.getByLabel('Buscar dados do mangá').fill('fora do ar');
  await page.getByLabel('Buscar dados do mangá').press('Enter');
  await expect(page.getByText('A busca não respondeu.')).toBeVisible();
  await page.getByLabel('Arquivos dos capítulos').setInputFiles(upload('cap 1.cbz', await chapterFile()));
  await page.getByLabel('Título', { exact: true }).last().fill(`À mão ${newEmail()}`);
  await page.getByLabel('Capa').setInputFiles(upload('capa.png', await image(20)));
  await page.getByLabel('A obra é autorizada').check();
  await page.getByRole('button', { name: 'Adicionar 1 capítulo' }).click();
  await expect(row(page, 'cap 1.cbz').getByText('Adicionado')).toBeVisible();
});

test('tela de adicionar sem falhas de acessibilidade', async ({ page }) => {
  await signUpAdmin(page);
  await page.goto('/pt-BR/adicionar');
  await page.getByLabel('Mangá', { exact: true }).selectOption('Novo mangá');
  await page.getByLabel('Arquivos dos capítulos').setInputFiles([
    upload('cap 1.cbz', await chapterFile()),
    upload('fotos.rar', Buffer.from('x')),
  ]);
  await page.getByLabel('Buscar dados do mangá').fill('rain');
  await page.getByLabel('Buscar dados do mangá').press('Enter');
  await expect(page.getByRole('button', { name: /The Rain Courier/ })).toBeVisible();
  await page.getByText('Gêneros (opcional)').click();
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((v) => v.id)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  }
});
