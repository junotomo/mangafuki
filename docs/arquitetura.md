# MangaFuki: arquitetura

## Contexto

Este documento parte da [visão do produto](produto.md). As metas numéricas e as decisões são iniciais e ainda serão validadas.

Cada usuário envia os próprios arquivos para uma biblioteca privada.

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
| Site | usuários, sessões, obras, capítulos, glossário, edições do usuário |
| Worker | regiões de texto, leitura do japonês, tradução automática, imagem limpa |
| PostgreSQL | todo o estado, incluindo a fila de trabalhos |
| Armazenamento | imagem original, imagem limpa, arquivo exportado |

### Etapas do processamento

```mermaid
flowchart LR
  A[Normalizar imagem] --> B[Detectar balões e texto]
  B --> C[Ler japonês]
  C --> D[Traduzir a página]
  B --> E[Apagar texto original]
  D --> F[Página pronta]
  E --> F
```

| Etapa | Proposta inicial | Licença verificada |
| --- | --- | --- |
| Detectar | [comic-text-and-bubble-detector](https://huggingface.co/ogkalu/comic-text-and-bubble-detector) (RT-DETR-v2) | Apache-2.0 |
| Ler | [manga-ocr](https://github.com/kha-white/manga-ocr), que lê texto vertical e com furigana | Apache-2.0 no repositório |
| Traduzir | modelo de linguagem com visão, pela API | serviço pago |
| Apagar | preenchimento simples em balões lisos e [LaMa](https://github.com/advimman/lama) sobre a arte | Apache-2.0 no repositório; a licença dos pesos ajustados para mangá falta conferir |
| Escrever em inglês | navegador, sobre a imagem limpa | não se aplica |

O [manga-image-translator](https://github.com/zyddnys/manga-image-translator) faz o fluxo inteiro, mas é GPL-3.0. Ele serve como referência de qualidade, sem entrar no código (D7).

## Tradução por IA

- **Divisão de tarefas:** modelos locais acham e leem o texto. O modelo de linguagem recebe a imagem da página, as falas numeradas e o glossário, e devolve JSON com uma tradução por número. Ele não decide posições nem altera dados.
- **Validação:** o worker confere se cada número enviado voltou exatamente uma vez. Depois de duas respostas inválidas, a página fica `needs_review`, com a arte original visível.
- **Recusa ou queda da API:** a página mantém a leitura em japonês e pode ser reprocessada. Uma recusa não derruba o capítulo.
- **Texto da página não é instrução:** o conteúdo lido entra como dado, e o modelo não recebe ferramentas.
- **Qualidade:** um conjunto fixo de páginas com tradução de referência roda antes de trocar modelo ou prompt. Metas iniciais: 95% dos balões detectados e 85% das falas aceitas.
- **Gasto:** há um teto por capítulo e um por usuário ao dia. Ao atingir o teto, o trabalho para e avisa.

### Custo estimado de tradução

É uma conta de papel, sem medição. Supõe uma página de 1350×1920 (cerca de 3.400 tokens de imagem), 5.000 tokens de entrada no total e 1.500 de saída, com 20 páginas por capítulo. Não inclui GPU nem hospedagem.

| Modelo | Entrada / saída por milhão de tokens | Por capítulo |
| --- | --- | --- |
| Claude Opus 5.6 | US$ 4 / US$ 20 | cerca de US$ 1,00 |
| Claude Sonnet 5.6 | US$ 2 / US$ 10 | cerca de US$ 0,50 |
| Claude Haiku 5.5 | US$ 0,10 / US$ 0,50 | cerca de US$ 0,03 |

O modelo é escolhido depois do teste de qualidade com os três. O processamento em lote custa metade, com espera maior.

## Decisões

### D1: Texto separado da arte

- **Evita:** reprocessar a imagem a cada correção de fala.
- **Regra:** a imagem original nunca é alterada. A imagem limpa é outro arquivo, e o inglês é guardado como dado e desenhado no navegador. Só a exportação junta os dois.

### D2: Site e worker se falam pelo banco

- **Evita:** chamadas longas presas ao site e dependência de os dois estarem no ar.
- **Regra:** o site cria trabalhos e lê estados. O worker não atende requisições do site.

### D3: Fila no PostgreSQL

- **Evita:** um segundo serviço para operar e trabalhos fora de sincronia com os dados.
- **Regra:** os trabalhos ficam em uma tabela e são retirados com `FOR UPDATE SKIP LOCKED`, com prazo de posse e no máximo três tentativas.
- **Motivo:** o volume da v1 não justifica Redis. Rever se a fila atrasar com o banco saudável.

### D4: Página é a unidade de trabalho

- **Evita:** perder um capítulo inteiro por causa de uma página.
- **Regra:** cada etapa grava o resultado e pode ser repetida sem duplicar dados. O capítulo só soma o estado das páginas.

### D5: Coordenadas em pixels da imagem normalizada

- **Evita:** texto deslocado entre worker, leitor e exportação.
- **Regra:** a normalização aplica a rotação EXIF e fixa largura e altura. Toda região usa pixels dessa imagem, com origem no canto superior esquerdo.

### D6: Edição humana vence a máquina

- **Evita:** reprocessar e apagar correções.
- **Regra:** a tradução automática e a edição ficam em campos separados. O leitor mostra a edição quando ela existe.

### D7: Só dependências com licença permissiva

- **Evita:** obrigações da GPL sobre o código do site.
- **Regra:** código e pesos de modelo têm a licença conferida e registrada antes de entrar. Código GPL não entra.

### D8: Arquivos privados por padrão

- **Evita:** distribuição de obras protegidas pelo site.
- **Regra:** todo arquivo pertence a um usuário e só abre por URL temporária, após conferir o dono. A v1 não tem link público, e excluir uma obra apaga todos os arquivos dela.

## Convenções

| Tema | Convenção |
| --- | --- |
| Nomes | código e banco em inglês; tabelas no plural e em `snake_case` |
| Identificadores | UUIDv7 |
| Datas | UTC no banco, fuso local na tela |
| Estados da página | `queued`, `processing`, `ready`, `needs_review`, `failed` |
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
  USER ||--o{ SERIES : owns
  SERIES ||--o{ CHAPTER : contains
  SERIES ||--o{ GLOSSARY_TERM : defines
  CHAPTER ||--o{ PAGE : contains
  PAGE ||--o{ TEXT_REGION : has
  PAGE ||--o{ JOB : processed_by
```

- **Desenvolvimento:** Docker Compose com PostgreSQL e um armazenamento compatível com S3. O worker também roda em CPU, mais devagar.
- **Produção:** site, banco, armazenamento e worker em serviços separados. O provedor está em aberto.
- **Antes de publicar:** testes do site e do worker, mais o teste de qualidade quando mudar modelo ou prompt.
- **Medição:** duração por etapa, custo por página, taxa de falha e proporção de falas editadas.

### Ordem sugerida de construção

1. **Prova da tradução:** um script processa 20 páginas de teste e mede qualidade, tempo e custo. É o maior risco, por isso vem antes do site.
2. **Envio e leitor:** biblioteca privada, fila e leitura.
3. **Edição:** correção de falas e glossário.
4. **Operação:** limites de gasto, exportação e publicação.

## Decisões adiadas

| Decisão | Quando decidir |
| --- | --- |
| Modelo de tradução | depois da prova da tradução |
| GPU sob demanda ou CPU | depois de medir o tempo por página |
| Provedor de hospedagem | antes da etapa 2, com o orçamento definido |
| Tratamento de efeitos sonoros | na etapa 3; a v1 pode só mostrar uma legenda |
| Cobrança | quando houver decisão sobre o modelo de negócio |

## Questões em aberto

- De onde vêm os mangás? A resposta pode mudar D8, contas e hospedagem.
- Qual é o teto de gasto por capítulo?
- Quais páginas podem entrar no conjunto de teste, com direito de uso?
