# MangaFuki

> Este documento descreve a tradução por IA, que está pausada. A primeira versão do site tem um catálogo único, publicado pelo administrador, com leitura, comentários, favoritos e avisos de capítulo novo.

## Resumo

MangaFuki é um site que recebe páginas de mangá em japonês e devolve as mesmas páginas em inglês ou português. A IA encontra o texto, lê o japonês, traduz com o contexto da cena, apaga o original e escreve a tradução no lugar. A interface do site existe em português, inglês e espanhol.

A primeira versão atende quem já tem as páginas e quer lê-las em inglês ou português. A pessoa envia um capítulo, escolhe o idioma, acompanha o processamento, lê no navegador e corrige as falas que ficaram ruins.

## Problema

Muitos mangás não têm edição em inglês nem em português. Quem não lê japonês depende de tradutores de imagem genéricos, que tratam cada balão isoladamente, perdem quem está falando e cobrem a arte com caixas de texto.

## Solução

1. A pessoa envia imagens ou um arquivo CBZ/ZIP de um capítulo e escolhe para qual idioma traduzir.
2. O site processa página por página, e cada página pode ser lida assim que fica pronta.
3. O leitor abre da direita para a esquerda e alterna entre o japonês e as traduções prontas. Outro idioma pode ser pedido depois, sem reenviar as páginas.
4. A pessoa clica em um balão para corrigir a tradução, sem reprocessar a imagem.

## Diferenciais

- **Contexto:** a tradução vê a página inteira e um glossário da obra, então nomes e tom se mantêm entre capítulos.
- **Correção simples:** o texto é guardado separado da arte, e por isso continua editável.
- **Leitura no navegador:** projetos abertos como [manga-image-translator](https://github.com/zyddnys/manga-image-translator), [Comic Translate](https://github.com/ogkalu2/comic-translate) e [Koharu](https://github.com/koharu-rs/koharu) já traduzem mangá, e o Koharu também oferece revisão e leitor. A diferença aqui é não precisar instalar nada nem ter GPU.

## Público

Leitores que têm mangás em japonês, não leem o idioma e querem entender a história com conforto. Público secundário: tradutores amadores que querem um bom primeiro rascunho.

## Critérios de sucesso

Valores iniciais, a validar com um conjunto de páginas de teste.

- Pelo menos 95% dos balões com fala são detectados.
- Em cada idioma de tradução, pelo menos 85% das falas são aceitas sem edição por alguém que lê japonês e esse idioma.
- A primeira página fica pronta em até 30 segundos, e um capítulo de 20 páginas em até 5 minutos.
- O custo de IA por capítulo e por idioma é conhecido e tem um teto.
- Todas as telas funcionam nos três idiomas da interface, sem texto cortado nem por traduzir.

## Escopo

**Na v1:** envio de JPG, PNG, WebP e CBZ/ZIP; tradução do japonês para inglês e português do Brasil; interface em português, inglês e espanhol; biblioteca privada; leitor; edição de falas; glossário por obra e idioma; exclusão completa dos arquivos.

**Fora da v1:** catálogo público, captura de páginas de outros sites, tradução para espanhol e outros idiomas, aplicativo de celular, pagamentos, redesenho artístico de efeitos sonoros.

Cada usuário envia os próprios arquivos. Um catálogo público precisaria de autorização dos donos das obras e mudaria o escopo.

## Visão

Tradução para espanhol e outros idiomas, colaboração entre tradutores e, com autoria autorizada, publicação de obras traduzidas.

## Questões em aberto

- De onde vêm os mangás: envio do usuário, catálogo licenciado ou uso pessoal?
- O site será gratuito, pago ou de uso próprio?
- Qual é o orçamento mensal para IA e hospedagem?
