---
name: retro-equipe
description: Retrospectiva da equipe de agentes. Mede o gasto e as falhas das sessões recentes (tokens por agente, bloqueios da guarda, esperas por aprovação, revisões reprovadas, uso do mapa do código) e propõe melhorias pequenas e testadas para o usuário aprovar. Use quando o usuário pedir /retro-equipe ou uma retrospectiva da equipe, ou quando o boletim de início disser que a retrospectiva está pendente e o usuário aceitar.
---

# Retrospectiva da equipe

Objetivo: transformar o que aconteceu nas sessões em poucas mudanças, testadas, na equipe ou nas notas de área. A equipe não se altera sozinha: você mede e propõe, o usuário escolhe, os testes conferem.

## 1. Medir

Rode, num comando só:

```
node "__PASTA_CLAUDE__/hooks/equipe-medir.mjs" --dias 7 --retro
```

Se o `node` não for encontrado, use o caminho completo `"__NODE__"` no lugar de `node` (no PowerShell, com `&` na frente: `& "__NODE__" "__PASTA_CLAUDE__/hooks/equipe-medir.mjs" --dias 7 --retro`). Se o usuário pedir outro período, troque `--dias 7`; para um projeto só, acrescente `--projeto <parte do nome>`.

A saída traz o gasto por agente, para onde vai o custo (por fonte: regras e prompt, pedidos, avisos, leitura de arquivos, terminal, relatórios, o que os agentes escrevem), os sinais, a seção das travas, o teste de desligar uma trava, a divisão por projeto, a pasta da cópia da equipe e, a partir da segunda retrospectiva, a comparação com a anterior e as propostas daquela vez. O custo vem em preço de API: na assinatura ele serve como proporção do limite usado, não como conta.

Se existir um resultado dos testes de comportamento (`__PASTA_CLAUDE__/equipe-diario/comportamento-*.json`, o mais recente), leia também: cada checagem que falhou é um sinal direto e entra no diagnóstico ao lado dos números. Se o último tiver mais de 7 dias ou não existir, sugira rodar `node testes/comportamento/rodar.mjs` na pasta da equipe antes de aplicar mudanças.

A seção "Travas" vem do registro das travas (`__PASTA_CLAUDE__/equipe-diario/travas-AAAA-MM.log`), que só guarda data, trava, decisão, tempo, tipo de agente e chave da chamada: não tem conteúdo nenhum. "Fugas do mapa" conta, entre as chamadas do Explore e do revisor em que a trava do mapa decidiu (consultou ou fugiu), as que fugiram. A linha "Custo do mestre por modelo" aparece quando o mestre usou mais de um modelo no período: use-a para dizer quanto uma troca de modelo economizaria, em vez de estimar. "Erros nas consultas ao mapa" vem de `mapa-erros-AAAA-MM.log`, na mesma pasta: o começo da mensagem de erro da ferramenta do mapa, com o que parece caminho ou nome de projeto trocado por `<caminho>` e `<projeto>`. "Leituras de código do mestre por pedido" dá a mediana e o máximo entre os pedidos que leram código.

Trabalhe só com essa saída e com esse resultado. Não abra as transcrições das sessões: elas têm código e dados pessoais do usuário, e a medição já traz o que importa.

## 2. Diagnosticar

Compare os números com a tabela abaixo. Os limites são pontos de partida, não verdades: diga quando um número está perto do limite e pode ser acaso, principalmente com poucas sessões.

| Sinal | Causa provável | Mudança que costuma resolver |
|---|---|---|
| Explore consultou o mapa em menos da metade das chamadas, em projeto médio ou grande | contexto automático não chegou (hooks não instalados) ou o Explore ignora | conferir se o boletim aparece no início da sessão; reforçar o prompt do Explore; em último caso, Explore em `sonnet` só naquele projeto |
| Mapa antes da primeira leitura de código abaixo de 100% no Explore ou no revisor | a trava do mapa não pegou (projeto pequeno, mapa não declarado, trava desligada) ou o briefing manda ler um arquivo direto | conferir se o projeto declara o mapa e se `mapa` não está em `EQUIPE_DESLIGAR`; ajustar a trava do mapa (`hooks/equipe-mapa.mjs`) com caso de teste; no briefing, pedir a pergunta e não o arquivo |
| Fugas do mapa acima de 5% | o mapa não responde (índice velho ou servidor fora do ar) ou o agente insiste na leitura | conferir `index_status` no início da chamada; reforçar no prompt do agente o que fazer quando o mapa falha |
| "mapa: falhou" na seção das travas, ou a linha "Erros nas consultas ao mapa" | a chamada da ferramenta do mapa deu erro: não é a trava que falhou. A linha dos erros traz a mensagem mais comum | conserte pela mensagem: programa do mapa fora do ar ou velho (rodar o diagnóstico e reinstalar), projeto sem índice (indexar) ou parâmetro errado na chamada (ajustar o prompt do agente). Não proponha mudar `hooks/equipe-mapa.mjs` por causa disso |
| Prova barrou com "foi para segundo plano" ou "passou do tempo do terminal" | a suíte demora mais que o tempo do comando, e o resultado não é visto | conferir `env.BASH_MAX_TIMEOUT_MS` no `settings.json` (o instalador grava 60 minutos); suíte acima disso: pôr na lista do verificador uma linha mais curta (por pasta ou por módulo) |
| Mais de 150 mil tokens de entrada por chamada do Explore, ou passos de Haiku acima de 100 mil | perguntas grandes demais, leitura de arquivos inteiros | dividir as perguntas; nota de área dizendo por onde começar; apertar a trava de leitura (`EQUIPE_EXPLORE_LEITURAS`, `EQUIPE_EXPLORE_LINHAS`) |
| Mais de 20 leituras do mestre por sessão, ou mestre acima de 70% do custo | o mestre lê em vez de delegar; sessões longas | reforçar "Quando delegar"; sessões mais curtas |
| Leituras de código do mestre por pedido com mediana acima de 3 | o mestre lê código em vez de delegar ao Explore, ou o orçamento de leitura não pegou | conferir a trava `orcamento` (limite de linhas em `EQUIPE_MESTRE_LINHAS`); reforçar "Quando delegar" |
| Uma compactação ou mais por sessão | sessões longas demais | uma sessão por tarefa; plano em `.revisao/plano.md` |
| Trava com registro `insistiu` (barrou 3 vezes no mesmo pedido) | a trava não tem saída naquele caso, ou o agente não entendeu o caminho que ela indica | conferir a saída declarada da trava em `hooks/equipe-pre.mjs` (`saida`); se o caso é legítimo, abrir o caminho; se não, deixar a mensagem mais clara |
| O mesmo bloqueio da guarda 3 vezes ou mais | o agente não sabe o limite, ou o comando é legítimo e deveria passar | se for legítimo e seguro: caso de teste em `testes/casos-guarda.txt` e ajuste na guarda; se não: uma frase no prompt do agente dizendo o que fazer no lugar |
| Pedidos de aprovação respondidos pelo usuário (a sessão parou esperando) | ação da lista de confirmação no meio da tarefa | levar a ação para o fim (regra "O que pede confirmação fica para o fim"); se for `execute_sql`, conferir se o projeto tem a `supabase-leitura` configurada e autenticada (a trava de SQL só redireciona) |
| Muitas ações barradas pelo modo Auto | o agente tenta algo que o classificador considera arriscado ou fora do pedido | frase no prompt do agente dizendo o caminho certo; nunca liberar a ação sem o OK do usuário |
| Mais de 30% das revisões reprovadas | briefing do implementador sem critério claro, ou item do checklist do revisor que o implementador não conhece | contrato de briefing; copiar o item do checklist para o prompt do implementador |
| Mais de 20% das tarefas do implementador não concluídas | escopo ou contexto faltando no briefing | contrato de briefing; nota de área |
| Subidas de modelo frequentes num agente | o modelo padrão é fraco para aquele projeto | agente próprio no projeto (`.claude/agents/<nome>.md`) com modelo maior |
| Recusas de permissão | o agente tentou o que o usuário não queria | trava ou frase que evite a tentativa |
| Uma trava barrando muito (várias vezes por sessão, quase sempre no mesmo tipo de agente) | possível falso positivo, ou o agente não sabe o caminho que a trava espera | caso de teste com o uso legítimo e ajuste na trava; se o bloqueio for certo, frase no prompt do agente dizendo o que fazer no lugar |
| Hook lento: pior caso acima de 300 ms em `pre`, `pos` ou `eventos` | trava que roda `git` ou lê arquivo grande a cada ferramenta | medir qual trava pesa (o tempo de cada uma está no registro); cache ou saída rápida antes da parte cara |
| Entregas sem verificação | o implementador editou código depois do último teste e insistiu em entregar | frase no prompt do implementador sobre rodar a verificação no fim; conferir a lista de comandos do verificador na nota de área |
| Mudança grande concluída sem revisão | o mestre fechou a tarefa (mais de 50 linhas ou área sensível) sem chamar o revisor, mesmo avisado | reforçar a regra da revisão no fim da tarefa; conferir se a trava `revisao` não está em `EQUIPE_DESLIGAR` |
| Trava `prova` com `concluiu-sem-prova` | o mestre fechou com código mudado e sem verificação verde com o código de agora, mesmo avisado | conferir se o briefing do verificador traz a linha da lista sem filtro; se o projeto não tem teste possível, dizer isso ao usuário em vez de encerrar calado |
| Trava `revisao` com `reprovou` ou `concluiu-com-reprovacao` | o revisor reprovou e o mestre encerrou sem corrigir | conferir se os achados chegaram ao usuário; se o mesmo tipo de achado se repete, levar a lição à camada certa (checagem no revisor, teste, nota de área) |
| Trava `convergencia` com `parou` | a mesma falha voltou depois de três tentativas no mesmo pedido | olhar o briefing das três: faltou contexto, a tarefa estava mal formulada, ou a causa estava fora do escopo; nota de área com o que se descobriu |
| Trava `modulo` com `falhou:<nome>` | um módulo das travas não carregou (instalação pela metade, erro no script) | rodar a linha de instalação de novo; se continuar, abrir o diagnóstico e corrigir o script com caso de teste |
| Muitos comandos barrados pelo modo Auto, o mesmo programa e subcomando se repetindo | o agente tenta um caminho que o classificador do Claude Code não aceita | dizer no agente (ou na nota de área) o caminho aceito para aquele comando; se o comando é sempre legítimo no projeto, a regra de permissão certa no `settings.json` do projeto, com o OK do usuário |
| Trava `mapa` com `fuga-sem-tentar` | o agente repetiu a leitura sem consultar o mapa | conferir se as ferramentas do mapa existem na sessão (o diagnóstico mostra); se existem, frase no prompt do agente com a ordem do mapa |
| Trava `revisao` com muitas `pausou-sem-revisao` | o mestre para para perguntar com mudança grande ainda sem revisor | levar a pergunta para antes de implementar (plano) ou chamar o revisor antes de perguntar |
| Trava `orcamento` com muitas `devolveu` | o mestre tenta ler arquivo grande inteiro e o Read recusa (a conta volta, mas o passo foi gasto) | reforçar "Read com offset e limit" na regra; nota de área dizendo onde está cada parte do arquivo grande |
| Trava `conversa` (avisou) várias vezes na mesma sessão | conversa longa demais: cada resumo deixa a sessão mais cara | abrir conversa nova por tarefa; o plano em `.revisao/plano.md` e a memória levam o que precisa continuar |
| Saída de terminal acima de 20% do custo | log de teste ou de build inteiro entrando no contexto | trocar a linha da lista do verificador pelo modo resumido do comando (`flutter test --reporter compact`, `npm test -- --silent`, `pytest -q`); o verificador já devolve só o resumo |
| Leitura de arquivos acima de 25% do custo | arquivos inteiros lidos (mestre ou agentes) em vez do trecho | conferir as travas de leitura (`orcamento`, `leitura`) e o mapa; nota de área dizendo onde está cada coisa |
| Começo de cada conversa acima de 35% do custo | regras e agentes longos relidos em muitas sessões e chamadas curtas | enxugar a regra global e os agentes (o texto fixo é relido a cada passo); juntar tarefas pequenas parecidas num só implementador |
| O que os agentes escrevem acima de 40% do custo | respostas e relatórios longos, ou raciocínio extenso | encurtar o formato dos relatórios; conferir o esforço (effort) de cada agente |
| Correções de bug com teste vermelho antes da correção abaixo de 80% | o implementador corrige antes de reproduzir o bug, e o teste "que passa" pode não provar nada | frase no prompt do implementador; se continuar baixo, trava que exige o teste vermelho antes da primeira edição de código numa correção |
| A mesma falha voltou (convergência barrou ou avisou várias vezes) | tentativas iguais: falta algo que o agente não vê, ou a tarefa está mal formulada | briefing de correção com "Já tentado" e o esperado e o que apareceu; replanejar mais cedo; nota de área com a armadilha |
| Sessões com mudança de código que atualizaram o progresso abaixo de 70% | o mestre fecha sem registrar onde parou, e a sessão seguinte descobre tudo de novo | reforçar a regra "Continuidade"; se continuar baixo, uma trava que lembra o progresso no fim de uma mudança grande |
| Trava `objetivo` com `sem-progresso` | o objetivo travou: a mesma pendência cobrada 3 vezes sem o código mudar | olhar a pendência: teste que falha por causa externa ou "Pronto quando" mal escolhido; ajustar a skill `objetivo` |
| Trava `sobras` avisando muito | prints e marcas de depuração entram nas mudanças | frase no prompt do implementador; se for falso positivo, ajustar o padrão em `hooks/equipe-sobras.mjs` com caso de teste |

### Teste de desligar uma trava

Cada trava existe porque o modelo não fazia aquilo sozinho. Com modelos melhores, uma trava pode virar só custo. A medição traz a seção "Teste de desligar uma trava":

- **Terminado:** compare os indicadores ligados àquela trava (tabela abaixo) com a retrospectiva anterior. Nada piorou: proponha tirar a trava de vez (mudança na equipe, com teste). Piorou: proponha mantê-la. Nos dois casos, o teste se encerra com `--fim-teste` depois da decisão.
- **Em andamento:** não proponha outro teste; espere a data.
- **Candidata:** inclua entre as propostas um teste de 7 dias com ela desligada, se ela se aplica aos projetos do período (a trava do mapa não diz nada em projeto pequeno). Diga o indicador a observar.

| Trava | Indicador a observar |
|---|---|
| `orcamento` | leituras de código do mestre por pedido; custo do mestre |
| `mapa` | mapa antes da primeira leitura de código; fugas do mapa |
| `leitura` | tokens de entrada por chamada do Explore |
| `briefing` | tarefas do implementador não concluídas; revisões reprovadas |
| `analisar` | entregas sem verificação; revisões reprovadas |
| `modelo` | custo dos agentes genéricos (gasto por agente) |
| `conversa` | compactações por sessão; custo por sessão |

Só essas travas entram em teste. Revisão, prova, verificação, escopo, objetivo e as de segurança (guarda, push, segredos, banco) nunca. A convergência e o paralelo também não: guardam casos raros (a mesma falha em laço, dois implementadores no mesmo arquivo), então agir pouco não quer dizer que sobram. Nem o aviso de sobras de depuração, que a medição não tem como avaliar.

Se uma proposta da retrospectiva anterior foi aplicada e o indicador dela não mudou, diga isso e proponha desfazer ou trocar.

## 3. Propor

No máximo 5 propostas, das que mais economizam ou mais evitam erro. Para cada uma:

- **Problema**, com o número que o mostra.
- **Mudança**: arquivo e o que muda, em uma ou duas linhas.
- **Como verificar**: o teste novo ou alterado e o indicador que deve mudar na próxima retrospectiva.
- **Custo e risco**, em uma linha.
- **Camada**: onde a lição entra, que é onde ela para de se repetir:
  - **ferramenta** (o agente não tinha como ver ou fazer: uma ferramenta, um acesso só de leitura, um comando liberado);
  - **memória** (repetiu o que já tinha dado errado: "Já tentado" no plano, nota de área, linha de "nunca" na nota);
  - **checagem** (deu "pronto" sem prova: teste exigido, trava de verificação, item no checklist do revisor);
  - **forma do trabalho** (a ordem, a divisão ou o paralelo estavam errados: regra de divisão no briefing, um agente a mais ou a menos);
  - **portão** (passou o que não devia, ou parou o que podia seguir: a faixa pelo custo de desfazer, quem aprova).
  Lição na camada errada vira conselho, e conselho é ignorado: "tome cuidado com X" no prompt é a camada errada quando cabe uma trava ou um teste.

Regras:

- Prefira trava a regra escrita: caso de teste mais regra na guarda, bloqueio no `settings.json`, hook ou linha na nota de área. Regra escrita só quando não houver trava possível.
- Nunca afrouxe segurança por conta própria: tirar a confirmação de uma ação sem volta, liberar comando destrutivo ou leitura de `.env`. Isso só aparece como opção, com o risco escrito, e só entra com o OK explícito do usuário.
- O repositório da equipe é público. Nas mudanças nele, nada de nome de projeto, caminho do computador, trecho de código, nome de cliente ou dado pessoal. Lição que só vale para um projeto vai para a nota de área daquele projeto.
- Mudança de modelo ou de esforço de um agente vem com o efeito esperado no custo.

## 4. Decidir

Mostre o diagnóstico e as propostas de uma vez e faça uma única pergunta ao usuário: quais aplicar (múltipla escolha). Não aplique nada antes da resposta.

## 5. Aplicar

- **Lição de um projeto:** grave na nota de área do projeto atual (o `CLAUDE.md` da pasta).
- **Teste de trava aprovado:** rode `node "__PASTA_CLAUDE__/hooks/equipe-medir.mjs" --testar-trava <nome>`. A equipe pede o OK do usuário antes de rodar (o comando desliga a trava em todos os projetos). A trava fica desligada por 7 dias e volta sozinha (para voltar antes: `--fim-teste`). Não precisa da pasta da equipe.
- **Mudança na equipe:** é feita na cópia da equipe, cuja pasta aparece na saída da medição. Se esta sessão não estiver aberta nessa pasta, não edite de fora: guarde as propostas (passo 6) e diga ao usuário para abrir uma sessão na pasta da equipe e pedir "aplique a última retrospectiva" (o comando `--ultima` mostra as propostas guardadas).
- **Na pasta da equipe:**
  1. Faça a mudança.
  2. Rode os testes: `powershell -ExecutionPolicy Bypass -File .\testes\testar-guarda.ps1`, `powershell -ExecutionPolicy Bypass -File .\testes\testar-instalador.ps1` e `node --test testes/equipe-node.test.mjs testes/travas.test.mjs testes/medidor-travas.test.mjs testes/diagnostico.test.mjs`.
  3. Faça o commit com os caminhos dos arquivos.
  4. Faça push só se o usuário pedir.
  5. Diga ao usuário para rodar de novo a linha de instalação.

## 6. Guardar

Escreva as propostas, as aplicadas e as recusadas, cada uma com o indicador que deve mudar, em `.revisao/retro-propostas.md` do projeto atual. Se a pasta `.revisao/` não existir, crie-a com um arquivo `.revisao/.gitignore` contendo `*`. Depois rode:

```
node "__PASTA_CLAUDE__/hooks/equipe-medir.mjs" --guardar-propostas .revisao/retro-propostas.md
```

Guarde sempre, mesmo que o usuário não aplique nenhuma proposta: é isso que conclui a retrospectiva. A medição deste passo só vira a base de comparação quando as propostas são guardadas. A próxima retrospectiva mostra essas propostas ao lado dos números novos, e é assim que se sabe o que funcionou.
