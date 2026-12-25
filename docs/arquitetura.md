# MangaFuki: arquitetura

## Contexto

Este documento parte da [visão do produto](produto.md). As metas numéricas e as decisões são iniciais e ainda serão validadas.

O catálogo é um só para todos os leitores. O administrador publica as obras, e só entram obras autorizadas ou de uso livre.

A interface existe em português, inglês e espanhol. Os mangás são traduzidos do japonês para inglês e português. São duas escolhas separadas: alguém pode usar o site em espanhol e ler em inglês.

## Visão geral

São duas partes que rodam separadas: um **site** em Next.js, que cuida de contas, biblioteca, leitor e edição, e um **worker** em Python, que processa as imagens. Eles se comunicam só pelo banco e pelo armazenamento de arquivos. O Python fica no worker porque os modelos de leitura de mangá são distribuídos para PyTorch.

```mermaid
flowchart LR
  U[Navegador] --> W[Site Next.js]
  W --> DB[(PostgreSQL: dados e fila)]
  W --> S[(Armazenamento S3)]
  K[Worker Python] --> DB
  K --> S
  K --> L[API de tradução]
```

| Parte | É dona de |
| --- | --- |
| Site | usuários, sessões, idioma da interface, obras, capítulos, glossário, edições do usuário |
| Worker | regiões de texto, leitura do japonês, tradução automática, imagem limpa |
| PostgreSQL | todo o estado, incluindo a fila de trabalhos |
| Armazenamento | imagem original, imagem limpa, arquivo exportado |

### Etapas do processamento

```mermaid
flowchart LR
  A[Normalizar imagem] --> B[Detectar balões e texto]
  B --> C[Ler japonês]
  B --> E[Apagar texto original]
  C --> D1[Traduzir para inglês]
  C --> D2[Traduzir para português]
  E --> F[Leitor]
  D1 --> F
  D2 --> F
```

Detectar, ler e apagar acontecem uma vez por página. Só a tradução se repete, uma vez para cada idioma pedido.

| Etapa | Proposta inicial | Licença verificada |
| --- | --- | --- |
| Detectar | [comic-text-and-bubble-detector](https://huggingface.co/ogkalu/comic-text-and-bubble-detector) (RT-DETR-v2) | Apache-2.0 |
| Ler | [manga-ocr](https://github.com/kha-white/manga-ocr), que lê texto vertical e com furigana | Apache-2.0 no repositório |
| Traduzir | modelo de linguagem com visão, pela API | serviço pago |
| Apagar | preenchimento simples em balões lisos e [LaMa](https://github.com/advimman/lama) sobre a arte | Apache-2.0 no repositório; a licença dos pesos ajustados para mangá falta conferir |
| Escrever a tradução | navegador, sobre a imagem limpa | não se aplica |

O [manga-image-translator](https://github.com/zyddnys/manga-image-translator) faz o fluxo inteiro, mas é GPL-3.0. Ele serve como referência de qualidade, sem entrar no código (D7).

## Tradução por IA

- **Divisão de tarefas:** modelos locais acham e leem o texto. O modelo de linguagem recebe a imagem da página, as falas numeradas, o idioma de destino e o glossário desse idioma, e devolve JSON com uma tradução por número. Ele não decide posições nem altera dados.
- **Validação:** o worker confere se cada número enviado voltou exatamente uma vez. Depois de duas respostas inválidas, a tradução da página naquele idioma fica `needs_review`, com a arte original visível. Os outros idiomas não são afetados.
- **Recusa ou queda da API:** a página mantém a leitura em japonês e pode ser reprocessada. Uma recusa não derruba o capítulo.
- **Texto da página não é instrução:** o conteúdo lido entra como dado, e o modelo não recebe ferramentas.
- **Qualidade:** um conjunto fixo de páginas, com tradução de referência em cada idioma, roda antes de trocar modelo ou prompt. Metas iniciais: 95% dos balões detectados e 85% das falas aceitas, medidas por idioma. Um idioma só é oferecido depois de passar.
- **Gasto:** há um teto por capítulo e um por usuário ao dia. Ao atingir o teto, o trabalho para e avisa.

### Custo estimado de tradução

É uma conta de papel, sem medição. Supõe uma página de 1350×1920 (cerca de 3.400 tokens de imagem), 5.000 tokens de entrada no total e 1.500 de saída, com 20 páginas por capítulo e um idioma. Cada idioma é uma chamada separada, então dois idiomas custam cerca do dobro. Não inclui GPU nem hospedagem.

| Modelo | Entrada / saída por milhão de tokens | Por capítulo e idioma |
| --- | --- | --- |
| Claude Opus 5.6 | US$ 4 / US$ 20 | cerca de US$ 1,00 |
| Claude Sonnet 5.6 | US$ 2 / US$ 10 | cerca de US$ 0,50 |
| Claude Haiku 5.5 | US$ 0,10 / US$ 0,50 | cerca de US$ 0,03 |

O modelo é escolhido depois do teste de qualidade com os três. O processamento em lote custa metade, com espera maior.

## Decisões

### D1: Texto separado da arte

- **Evita:** reprocessar a imagem a cada correção de fala.
- **Regra:** a imagem original nunca é alterada. A imagem limpa é outro arquivo, e cada tradução é guardada como dado e desenhada no navegador. Só a exportação junta os dois.

### D2: Site e worker se falam pelo banco

- **Evita:** chamadas longas presas ao site e dependência de os dois estarem no ar.
- **Regra:** o site cria trabalhos e lê estados. O worker não atende requisições do site.

### D3: Fila no PostgreSQL

- **Evita:** um segundo serviço para operar e trabalhos fora de sincronia com os dados.
- **Regra:** os trabalhos ficam em uma tabela e são retirados com `FOR UPDATE SKIP LOCKED`, com prazo de posse e no máximo três tentativas.
- **Motivo:** o volume da v1 não justifica Redis. Rever se a fila atrasar com o banco saudável.

### D4: Página é a unidade de trabalho

- **Evita:** perder um capítulo inteiro por causa de uma página.
- **Regra:** cada etapa grava o resultado e pode ser repetida sem duplicar dados. O preparo da imagem é um trabalho por página, e a tradução é um trabalho por página e idioma. O capítulo só soma esses estados.

### D5: Coordenadas em pixels da imagem normalizada

- **Evita:** texto deslocado entre worker, leitor e exportação.
- **Regra:** a normalização aplica a rotação EXIF e fixa largura e altura. Toda região usa pixels dessa imagem, com origem no canto superior esquerdo.

### D6: Edição humana vence a máquina

- **Evita:** reprocessar e apagar correções.
- **Regra:** a tradução automática e a edição ficam em campos separados, por fala e idioma. O leitor mostra a edição quando ela existe. Corrigir um idioma não altera o outro.

### D7: Só dependências com licença permissiva

- **Evita:** obrigações da GPL sobre o código do site.
- **Regra:** código e pesos de modelo têm a licença conferida e registrada antes de entrar. Código GPL não entra.

### D8: Catálogo único, publicado pelo administrador

- **Evita:** distribuição de obras protegidas pelo site.
- **Regra:** só o administrador adiciona obras e capítulos, e declara que cada obra é autorizada ou de uso livre. Uma única regra decide quem pode ver cada obra, e as imagens passam por ela. Excluir uma obra apaga todos os arquivos dela.

### D9: Tradução ligada à fala e ao idioma

- **Evita:** colunas por idioma, e refazer detecção e limpeza para cada tradução.
- **Regra:** cada fala guarda o japonês uma vez e tem no máximo uma tradução por idioma. O idioma é um código (`en`, `pt-BR`) de uma lista única. Incluir outro idioma acrescenta um código, um teste de qualidade e a conferência da fonte, sem mudar o esquema.

### D10: Só traduzir o que foi pedido

- **Evita:** pagar por idiomas que ninguém vai ler.
- **Regra:** o usuário escolhe um ou mais idiomas ao enviar o capítulo e pode pedir outro depois. O teto de gasto soma todos os idiomas.

### D11: Idioma da interface separado do idioma de leitura

- **Evita:** trocar o menu e mudar a tradução do mangá sem querer.
- **Regra:** a interface usa `pt-BR`, `en` e `es`, com o idioma no endereço da página. Todo texto de tela vem de um catálogo por idioma, e um teste falha se faltar uma chave em algum deles. O idioma de leitura é uma preferência à parte.

### D12: Visual vem do design system

- **Evita:** cores e componentes repetidos no site com valores diferentes.
- **Regra:** o site consome o pacote `mangafuki-ds` em versão fixa. Os componentes do pacote não trazem texto; o site passa o texto já traduzido.

## Convenções

| Tema | Convenção |
| --- | --- |
| Nomes | código e banco em inglês; tabelas no plural e em `snake_case` |
| Identificadores | UUIDv7 |
| Datas | UTC no banco, fuso local na tela |
| Estados da página e de cada tradução | `queued`, `processing`, `ready`, `needs_review`, `failed` |
| Idiomas | códigos BCP 47: `ja`, `en`, `pt-BR`, `es` |
| Fonte das falas | precisa cobrir os acentos do português e reduzir o tamanho até caber no balão |
| Esquema do banco | migrações ficam no site; o worker nunca altera o esquema |
| Configuração | variáveis de ambiente, incluindo o nome do modelo |
| Logs | JSON com o id do trabalho, sem imagem nem texto da obra |

## Tecnologias

Versões consultadas no npm e no PyPI em 24/12/2026, exceto Python e PostgreSQL, que indicam a linha escolhida.

| Nome | Versão |
| --- | --- |
| Next.js | 16.5.3 (inclui as correções de segurança da 16.5.2) |
| React | 19.3.1 |
| TypeScript | 7.1.2 |
| Drizzle ORM | 0.45.4 |
| Better Auth | 1.7.32 |
| next-intl | 4.17.5 |
| mangafuki-ds | primeira versão em desenvolvimento |
| PostgreSQL | 18 |
| Python | 3.13 |
| PyTorch | 2.16.0 |
| Transformers | 5.27.1 |
| manga-ocr | 0.1.16 |
| Anthropic SDK (Python) | 2.25.0 |

A combinação de manga-ocr com Transformers 5 e Python 3.13 ainda não foi testada. A primeira história do worker deve comprovar isso.

## Estrutura e operação

```text
apps/web/          site Next.js, migrações e leitor
services/worker/   etapas de processamento em Python
evals/             páginas de teste e medição de qualidade
docs/              documentação
```

```mermaid
erDiagram
  USER ||--o{ SERIES : publishes
  SERIES ||--o{ CHAPTER : contains
  SERIES ||--o{ GLOSSARY_TERM : "defines per language"
  CHAPTER ||--o{ PAGE : contains
  PAGE ||--o{ TEXT_REGION : has
  PAGE ||--o{ PAGE_TRANSLATION : "one per language"
  PAGE_TRANSLATION ||--o{ REGION_TRANSLATION : contains
  TEXT_REGION ||--o{ REGION_TRANSLATION : "one per language"
  PAGE ||--o{ JOB : processed_by
```

- **Desenvolvimento:** Docker Compose com PostgreSQL. O worker também roda em CPU, mais devagar.
- **Armazenamento:** as imagens ficam em um serviço compatível com S3 quando `S3_BUCKET` existe, ou em uma pasta (`STORAGE_DIR`) para desenvolver. Só o módulo `src/storage` sabe onde elas estão, e toda leitura passa pela regra de acesso. O navegador envia o arquivo do capítulo direto para `uploads/`, e o site o apaga depois de separar as páginas. Um envio esquecido sai no envio seguinte, depois de um dia.
- **Busca de dados:** `src/catalog/mangadex.ts` procura no MangaDex e devolve título, autores, gêneros, sinopse, ano e capa. Só o administrador usa. O site espera até 8 segundos, guarda cada busca por um dia e, sem resposta, o formulário aceita os dados à mão. A capa é baixada pelo site, porque o MangaDex não deixa outro site carregar a imagem direto. O rodapé do site mostra o crédito. As [regras da API](https://api.mangadex.org/docs/) proíbem anúncios e cobrança. As páginas dos capítulos não vêm de lá, porque grande parte são traduções sem licença dos autores.
- **Lista de capítulos:** a página do mangá mostra número, título e data dos capítulos que o MangaDex conhece, guardados por um dia. O clique abre a leitura oficial em outra aba: o capítulo na editora ou, sem ele, o site oficial da obra. Só as editoras listadas em `src/catalog/official.ts` viram link de capítulo.
- **Obras de uso livre:** a tabela `series` guarda o crédito que a licença exige, com os links da fonte e da licença, e a página do mangá mostra os três. `left_to_right` inverte as setas do leitor nos quadrinhos ocidentais. Por enquanto, esses campos são preenchidos direto no banco.
- **Nota e último capítulo:** os cartões mostram os dois como estão no MangaDex. Uma visita ao Início ou à biblioteca atualiza, depois da resposta, os mangás conferidos há mais de um dia (`src/catalog/refresh.ts`). Se o MangaDex falhar, os números antigos ficam e o site tenta de novo depois de uma hora.
- **Produção:** site na Vercel, banco e imagens no Neon, e-mail por SMTP. O worker fica para quando a tradução voltar. O limite de tentativas de entrada depende do cabeçalho `X-Forwarded-For`, que a Vercel preenche com o endereço real, e fica no banco. A hospedagem guarda cópias das imagens por uma hora, então uma imagem excluída pode abrir por até uma hora.
- **Antes de publicar:** testes do site e do worker, mais o teste de qualidade quando mudar modelo ou prompt.
- **Leitura:** o navegador mede quanto a primeira página demorou e envia só o tempo para `/api/medidas`. O site escreve um registro em JSON, sem a obra nem a pessoa.
- **Popularidade:** a tabela `visits` guarda quem abriu cada mangá em cada dia, no horário de São Paulo. O Top 10 conta pessoas diferentes na semana, no mês ou no ano atual. Um visitante sem conta vale pelo número aleatório do cookie `mf-visitante`, que dura um ano.
- **Avisos:** um capítulo novo cria um aviso para cada pessoa que favoritou o mangá, na mesma transação do envio. Os capítulos enviados juntos ficam em um aviso só. A coluna `notices.opened_at` guarda a primeira vez que o aviso foi aberto, para medir a proporção de avisos abertos em 7 dias.
- **Medição:** duração por etapa, custo por página, taxa de falha e proporção de falas editadas, separados por idioma.

### Ordem sugerida de construção

1. **Base e contas:** interface nos três idiomas, tema claro e escuro, conta e preferências.
2. **Envio e leitor:** capítulos em japonês ou inglês, biblioteca, busca e leitura.
3. **Comunidade:** comentários, favoritos e avisos de capítulo novo.
4. **Tradução (pausada):** um script processa 20 páginas de teste, em inglês e português, e mede qualidade, tempo e custo. Depois vêm a fila, a correção de falas e o glossário.
5. **Operação:** limites de gasto, exportação e publicação.

## Decisões adiadas

| Decisão | Quando decidir |
| --- | --- |
| Modelo de tradução | depois da prova da tradução |
| GPU sob demanda ou CPU | depois de medir o tempo por página |
| Provedor de hospedagem | antes da etapa 2, com o orçamento definido |
| Tradução para espanhol e outros idiomas | depois que inglês e português passarem no teste de qualidade |
| Tratamento de efeitos sonoros | na etapa 4; a v1 pode só mostrar uma legenda |
| Cobrança | quando houver decisão sobre o modelo de negócio |

## Questões em aberto

- Quais obras autorizadas ou de uso livre entram primeiro no catálogo?
- Qual é o teto de gasto por capítulo?
- Quais páginas podem entrar no conjunto de teste, com direito de uso?
