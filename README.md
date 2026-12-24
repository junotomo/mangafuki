# MangaFuki

Site para ler mangás, acompanhar capítulos novos e conversar sobre eles.

> Em construção. O site já tem três idiomas, tema claro e escuro, contas, envio de capítulos pelo administrador, biblioteca com busca, mais populares, o leitor e comentários. Os favoritos e os avisos vêm em seguida.

## Como vai funcionar

1. O administrador publica os capítulos, em japonês ou em inglês.
2. O site mostra em que idioma cada capítulo existe, e você lê no computador ou no celular.
3. Você favorita um mangá, recebe avisos de capítulos novos e comenta.

A tradução por IA do japonês para inglês e português faz parte do plano, mas está pausada até a leitura ficar pronta.

A interface estará disponível em português, inglês e espanhol.

## Tecnologias

Next.js, React e TypeScript, com os componentes do [mangafuki-ds](https://github.com/junotomo/mangafuki-ds). Os dados ficam no PostgreSQL, com Drizzle e Better Auth. Python entra com a tradução.

## Desenvolver

O site fica em `apps/web`. Ele precisa do Node 22.18 ou mais novo e do Docker, que roda o banco de dados.

```bash
cd apps/web
npm install
cp .env.example .env.local
docker compose up -d --wait
npm run db:migrate
npm run dev
```

Abra http://localhost:3000. Em desenvolvimento, o e-mail de recuperar a senha aparece no terminal. Para adicionar capítulos, crie uma conta no site e rode `npm run admin -- seu@email.com`. As imagens enviadas ficam na pasta `storage`. Antes de enviar uma mudança, rode `npm run check`, que confere os tipos, roda os testes, gera o site e testa as telas no navegador. Na primeira vez, instale o navegador dos testes com `npx playwright install chromium`.

Os textos das telas ficam em `apps/web/messages`, um arquivo por idioma. Um teste falha se faltar uma chave. O `mangafuki-ds` ainda não está no npm, por isso o pacote fica em `apps/web/vendor`.

## Documentação

- [Visão do produto](docs/produto.md)
- [Arquitetura](docs/arquitetura.md)

## Direitos autorais

O repositório não contém páginas de mangá. O catálogo do site aceita só obras autorizadas ou de uso livre.
