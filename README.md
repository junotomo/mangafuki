# MangaFuki

Site para ler mangás, acompanhar capítulos novos e conversar sobre eles.

> Em construção. O site já tem a base, com três idiomas e tema claro e escuro. A biblioteca e o leitor vêm em seguida.

## Como vai funcionar

1. Você adiciona um ou vários capítulos, em japonês ou em inglês.
2. O site mostra em que idioma cada capítulo existe, e você lê no computador ou no celular.
3. Você favorita um mangá, recebe avisos de capítulos novos e comenta.

A tradução por IA do japonês para inglês e português faz parte do plano, mas está pausada até a leitura ficar pronta.

A interface estará disponível em português, inglês e espanhol.

## Tecnologias

Next.js, React e TypeScript, com os componentes do [mangafuki-ds](https://github.com/junotomo/mangafuki-ds). PostgreSQL entra com as contas, e Python com a tradução.

## Desenvolver

O site fica em `apps/web` e precisa do Node 22 ou mais novo.

```bash
cd apps/web
npm install
npm run dev
```

Abra http://localhost:3000. Antes de enviar uma mudança, rode `npm run check`, que confere os tipos, roda os testes, gera o site e testa as telas no navegador. Na primeira vez, instale o navegador dos testes com `npx playwright install chromium`.

Os textos das telas ficam em `apps/web/messages`, um arquivo por idioma. Um teste falha se faltar uma chave. O `mangafuki-ds` ainda não está no npm, por isso o pacote fica em `apps/web/vendor`.

## Documentação

- [Visão do produto](docs/produto.md)
- [Arquitetura](docs/arquitetura.md)

## Direitos autorais

O repositório não contém páginas de mangá. O site é pensado para arquivos que o próprio usuário tem o direito de usar.
