# Modelos: preço, desempenho e onde cada um entra na equipe

Preços oficiais da Anthropic e índice por esforço da Artificial Analysis, consultados em 18 de novembro de 2026. Os testes oficiais da tabela de benchmarks são de 8 de outubro de 2026. Preços e modelos mudam: confira as fontes no fim antes de decidir com base nestes números.

## Preço por milhão de tokens (API)

| Modelo | ID | Entrada | Saída | Leitura de cache | Esforço padrão no Claude Code |
|---|---|---|---|---|---|
| Fable 5.2 | `claude-fable-5-2` | US$ 8 | US$ 40 | US$ 0,20 | high |
| Fable 5.1 | `claude-fable-5-1` | US$ 10 | US$ 50 | US$ 0,25 | high |
| Opus 5.5 | `claude-opus-5-5` | US$ 4 | US$ 20 | US$ 0,20 | medium |
| Sonnet 5.5 | `claude-sonnet-5-5` | US$ 2 | US$ 10 | US$ 0,10 | medium |
| Haiku 5.5, entrada até 100 mil tokens | `claude-haiku-5-5` | US$ 0,10 | US$ 0,50 | US$ 0,01 | medium |
| Haiku 5.5, entrada acima de 100 mil tokens | | US$ 0,50 | US$ 2,50 | US$ 0,05 | |

Em proporção: o Fable 5.2 custa 2 vezes o Opus, o Opus custa 2 vezes o Sonnet, e o Sonnet custa 20 vezes o Haiku. Na assinatura você não paga por token, mas modelos maiores consomem o limite de uso mais rápido, então a proporção continua sendo a referência. O Fable tem uma regra a mais: conforme o plano, o uso dele é cobrado em créditos de uso à parte (o seletor `/model` mostra "Requires usage credits" na linha dele, e o Claude Code pede o seu aceite uma vez).

## Inteligência e custo por esforço

O mesmo modelo rende e custa diferente em cada nível de esforço. A tabela traz o índice de inteligência da Artificial Analysis (quanto maior, melhor) e o custo de uma tarefa do teste. O custo só é publicado no esforço máximo: os valores com "~" são estimativas nossas, proporcionais aos tokens de saída de cada nível.

| Esforço | Haiku 5.5 | Sonnet 5.5 | Opus 5.5 | Fable 5.2 |
|---|---|---|---|---|
| low | 19 · ~US$ 0,04 | 26 · ~US$ 0,64 | 35 · ~US$ 0,97 | 54 · ~US$ 3,37 |
| medium | 25 · ~US$ 0,07 | 31 · ~US$ 0,88 | 48 · ~US$ 1,96 | 56 · ~US$ 3,96 |
| high | 30 · ~US$ 0,12 | 42 · ~US$ 1,64 | 52 · ~US$ 2,58 | 62 · ~US$ 8,23 |
| xhigh | 35 · ~US$ 0,21 | 50 · ~US$ 3,32 | 57 · ~US$ 4,65 | 62 · ~US$ 13,90 |
| max | 36 · US$ 0,41 | 55 · US$ 10,02 | 59 · US$ 10,04 | 65 · US$ 26,54 |

O que a tabela mostra:

- **O esforço pesa tanto quanto o modelo.** O Sonnet em médio (31) fica abaixo do Haiku em xhigh (35), que custa um quarto. O Sonnet só passa a valer o preço em alto (42).
- **O Opus em médio (48) é o melhor ponto do meio da tabela**: perto do Sonnet em xhigh (50) por 60% do custo. Subir o Opus para alto dá 4 pontos por 30% a mais.
- **O Fable 5.2 já começa acima do Opus**: em baixo (54) e em médio (56) ele empata com o Opus em xhigh (57) por um custo parecido ou menor. Em alto (62) custa o triplo do Opus em alto (52).
- **Esforço máximo quase nunca compensa**: em todos os modelos, o salto de xhigh para max dá de 1 a 5 pontos por 2 a 3 vezes o custo.

## Benchmarks oficiais (outubro de 2026)

| Teste | O que mede | Haiku 5.5 | Sonnet 5.5 | Opus 5.5 | Fable 5.1 |
|---|---|---|---|---|---|
| Terminal-Bench 4.0 | agente trabalhando no terminal | 39,2% | **70,6%** | 66,4% | 55,8% |
| FrontierCode 1.1 | código | 46,4% | 52,1% | **54,4%** | 50,3% |
| CursorBench 4.0 | código dentro do editor | — | 55,5% | **57,8%** | 51,8% |
| GDPval-AA v2.1 (Elo) | trabalho profissional | 1620 | 1844 | **1846** | 1735 |
| Humanity's Last Exam, com ferramentas | raciocínio difícil | 57,4% | 64,5% | **67,7%** | 65,6% |
| OSWorld 2.1 | uso de computador | 72,4%¹ | 80,1% | **81,8%** | 80,7% |

¹ Medido em outro subconjunto do teste; não compare direto com as outras colunas.

A coluna do Fable é a do 5.1, que ficava abaixo do Opus 5.5 e custava 2,5 vezes mais. Esta tabela não tem os números do Fable 5.2: para ele, vale a tabela por esforço acima.

Como os números foram obtidos: o Opus 5.5 aparece quase sempre em esforço máximo (no Terminal-Bench, em xhigh). Para o Sonnet 5.5, o FrontierCode é em xhigh. O Haiku não tem resultado por nível de esforço.

## O que isso decide na equipe

| Papel | Modelo e esforço | Por quê |
|---|---|---|
| mestre | Opus 5.5, médio (48 · ~US$ 1,96) | erro de plano contamina o resto, e este é o melhor ponto de custo da tabela. Alto dá 4 pontos por 30% a mais: só em planejamento difícil. |
| mestre, se o limite apertar | Sonnet 5.5, em alto | em médio o Sonnet cai para 31. Se trocar o modelo da sessão para Sonnet, suba o esforço da sessão para alto. |
| Explore | Haiku 5.5, alto (30 · ~US$ 0,12) | 1/20 do preço do Sonnet, feito para trabalho repetitivo. Sobe para alto porque precisa seguir passos (conferir e indexar o mapa, usar o apoio local) e, em baixo, pulava passos. O limite de 100 mil vale para cada passo, e o subagente reenvia todo o contexto a cada passo: é o volume lido ao longo da busca que estoura, não o briefing. Uma pergunta por chamada; busca grande, dividida em chamadas menores. |
| verificador | Haiku 5.5, baixo (19 · ~US$ 0,04) | só roda comandos e resume: pensar mais não muda a saída. |
| implementador | Sonnet 5.5, alto (42 · ~US$ 1,64) | no papel, o Opus em médio (48) custa só 20% a mais por tarefa. Na prática da equipe, o custo do implementador vem quase todo da entrada, relida a cada passo de uma tarefa longa, e aí o Opus custa o dobro. Fica o Sonnet em alto; o Opus entra na terceira tentativa da mesma falha. |
| revisor | Sonnet 5.5, alto; Opus 5.5 em área sensível e migração (52 · ~US$ 2,58) | o julgamento é onde o modelo maior mais ajuda, e a revisão de área sensível é rara. |
| agente genérico | Sonnet 5.5, alto | sem modelo na chamada ele herdava o Opus do mestre; sem esforço, herdava o médio da sessão, e o Sonnet em médio (31) rende menos que o Haiku em xhigh. A trava do modelo manda os dois. |
| hora difícil, a seu pedido | Fable 5.2 (62 em alto · ~US$ 8,23) | o mais inteligente, pelo dobro do preço do Opus por token e, conforme o plano, em créditos à parte. A equipe aceita `model: fable` onde aceita `model: opus` (revisão de área sensível, terceira tentativa do implementador), mas o mestre só usa quando você pede. Como modelo do dia a dia do mestre, dobra o gasto do papel que já é o maior da conta. |

**Apelido `fable`.** No Claude Code, o apelido `fable` aponta para o Fable que a sua versão conhece, que pode ainda ser o 5.1 (mais caro e mais fraco que o 5.2). Para garantir o 5.2, ponha `"ANTHROPIC_DEFAULT_FABLE_MODEL": "claude-fable-5-2"` no bloco `env` do `~/.claude/settings.json`. O instalador faz isso quando você usa `-ModeloMestre fable`. Quando sair um Fable mais novo, troque o valor ou apague a linha.

## Conselheiro (`/advisor`): o modelo forte só nos pontos de decisão

O Claude Code tem uma ferramenta experimental em que o modelo da sessão consulta um segundo modelo, mais forte, nos momentos que decidem a tarefa: antes de escolher um caminho, quando um erro volta, antes de dar a tarefa por pronta. Liga com `/advisor opus` (ou `"advisorModel": "opus"` no `settings.json`) e desliga com `/advisor off`. Os subagentes herdam o conselheiro, se o modelo deles aceitar o par: o implementador e o revisor (Sonnet) aceitam Opus ou Fable; o mestre em Opus aceita Opus ou Fable.

É a forma mais barata de pôr o Opus ou o Fable na equipe sem rodar o papel inteiro neles, mas a equipe não liga sozinha, por três motivos:

- **Custo que ainda não medimos.** Cada consulta manda a conversa inteira ao conselheiro, sem cache. Numa tarefa longa do implementador, isso pode ser caro.
- **Quem decide quando consultar é o modelo**, não uma regra: não há teto de consultas.
- **O Fable como conselheiro** é cobrado como o Fable (créditos à parte, conforme o plano) e pede o seu aceite antes.

Para experimentar: ligue `/advisor opus` por uma semana e compare o custo e as revisões reprovadas na `/retro-equipe`. Se o retrabalho cair mais do que o custo subir, mantenha.

## Mestre em opusplan e esforço calibrado

- **opusplan** é um modo oficial do Claude Code: Opus no modo de planejamento e Sonnet na execução. Na execução, o preço por token do mestre cai pela metade. Só rende se as tarefas médias e grandes começarem no modo de planejamento (a regra do plano diz isso). O instalador aceita `-ModeloMestre opusplan` (ou `opus`, `sonnet`, `fable`) e, sem a opção, não mexe no modelo. Decida depois de comparar: se as revisões reprovadas ou o retrabalho subirem na `/retro-equipe`, volte para `opus`.
- **Esforço dos subagentes**: o Explore, o implementador e o revisor estão em alto, e o padrão dos modelos 5.5 é médio. O esforço de cada um fica no arquivo do agente (`effort`); sem ele, o subagente herda o esforço da sessão. Fica o menor esforço que mantém 100% das checagens dos testes de comportamento. Para medir sem mexer na sua instalação, instale a equipe numa pasta à parte (`-Destino`) e rode `node testes/comportamento/rodar.mjs --config <pasta> --esforco Explore=medium,implementador=medium`, depois compare com a rodada em alto (`--comparar`). O indicador é o total de tokens de saída (raciocínio) por chamada, que a `/retro-equipe` mostra.
- **Cache**: a regra global e os prompts dos agentes não mudam de uma sessão para outra (nada de data ou número do dia neles), para o cache cobrar menos por eles; o que muda (boletim, contexto do projeto) vai depois, por hook. A parte de leitura em cache sobre a entrada aparece nos tokens da medição.

## O que estes números não dizem

- **São médias de testes públicos**: os oficiais, com os ajustes que a Anthropic escolheu; o índice por esforço, um composto de vários testes feito por terceiros (Artificial Analysis), com o custo por esforço estimado por nós, fora o do esforço máximo. Não mostram como cada modelo se sai no seu código. Meça numa tarefa real antes de mudar um papel de modelo.
- **Não servem para o mestre decidir a cada chamada.** Quem decide é a regra de escalonamento em `manual/equipe-mestre.md`. Esta tabela não fica nas regras para não pesar em toda chamada.
- **Há divergências pequenas entre páginas oficiais**: a leitura de cache do Sonnet 5.5 aparece como US$ 0,20 na página do modelo e US$ 0,10 na tabela de preços; o Elo GDPval do Sonnet aparece como 1844 e 1840.
- **Os benchmarks oficiais são da própria Anthropic**, e não incluem o Fable 5.2.

## Fontes

- [Visão geral dos modelos](https://platform.claude.com/docs/en/models/overview)
- [Preços](https://platform.claude.com/docs/en/about-claude/pricing)
- [Introducing Claude Opus 5.5](https://www.anthropic.com/claude-opus-5-5)
- [Introducing Claude Sonnet 5.5](https://www.anthropic.com/claude-sonnet-5-5)
- [Introducing Claude Haiku 5.5](https://www.anthropic.com/claude-haiku-5-5)
- [Configuração de modelos no Claude Code](https://code.claude.com/docs/en/model-config)
- [Conselheiro (advisor) no Claude Code](https://code.claude.com/docs/en/advisor)
- [Variáveis de ambiente do Claude Code](https://code.claude.com/docs/en/env-vars)
- [Artificial Analysis: índice de inteligência por modelo e esforço](https://artificialanalysis.ai/leaderboards/models)
