# Como funciona

## A ideia

Um modelo caro é bom em decidir e ruim de desperdiçar. Buscar um arquivo, rodar a suíte de testes e ler um log de 2 mil linhas não exigem o melhor modelo, mas ocupam o contexto de quem faz. A equipe separa essas tarefas:

- o **mestre** (Opus) só decide: entende, planeja, delega e confere;
- o trabalho volumoso vai para modelos baratos, em contextos descartáveis;
- o mestre recebe de volta um relatório de até 15 linhas, não o material bruto.

## Por que cada papel tem aquele modelo

| Agente | Por que esse modelo e esse esforço |
|---|---|
| mestre: Opus, médio | um planejamento ruim gera briefing ruim, e todo o resto herda o erro. É onde a capacidade rende mais. O custo fica controlado porque ele não lê em massa. |
| Explore: Haiku, alto | localizar e resumir é tarefa de volume. Não tem ferramenta de edição. O terminal serve só para o histórico do git, e uma guarda recusa o resto. Uma trava barra a leitura de mais de 300 linhas de uma vez e a 13ª leitura numa chamada: ele acha o trecho antes de ler. Leva o nome do subagente embutido do Claude Code para substituí-lo: o embutido roda no modelo da sessão principal, que aqui é o Opus. |
| implementador: Sonnet, alto | escrever código com escopo e critério definidos é o trabalho típico do Sonnet. Não pode criar outros agentes nem usar ferramentas de conectores, como as do Supabase. A guarda impede formatar a pasta inteira e rodar comando que altera o banco (ele escreve a migração; quem aplica é o mestre, com a sua aprovação), e ele relata os arquivos que mudou, comparando o `git status` do começo e do fim. |
| verificador: Haiku, baixo | rodar comandos e resumir falhas. A saída longa morre no contexto dele. A guarda só deixa passar os comandos da lista do projeto. Não carrega o `CLAUDE.md` nem as regras globais. |
| revisor: Sonnet, alto | erro que passa pela revisão sai caro, então o esforço sobe aqui. Em área sensível e em migração de banco, o mestre chama em Opus (o Fable também é aceito, a seu pedido). Não tem terminal: lê o diff que o mestre grava em `.revisao/diff.patch`. Não carrega o `CLAUDE.md` nem as regras globais: o briefing traz as regras do projeto que importam. |

O mestre pode subir o modelo de uma chamada específica. Isso é exceção e tem gatilho definido nas regras.

## O caminho de uma tarefa

Pedido: "o cupom de desconto não está sendo aplicado no total do carrinho".

1. **Mestre** entende o pedido e define o critério: um teste que reproduz o erro e passa depois da correção.
2. **Explore** recebe: "onde o total do carrinho é calculado e onde o cupom entra? Comece por lib/carrinho/". Devolve três caminhos com linha.
3. **Mestre** escreve o briefing do implementador, com objetivo, contexto, escopo, critério e como verificar. Se faltar um desses, a trava do briefing barra e devolve o modelo.
4. **Implementador** escreve o teste que falha, corrige, roda os testes afetados e devolve o relatório. A cada edição, o analisador do projeto devolve os erros do arquivo na hora; se ele tentar entregar sem rodar o teste depois da última edição, uma trava pede a verificação; no fim, a equipe compara o `git status` com o da partida e entrega ao mestre a lista do que mudou e do que ficou fora do escopo (também em `.revisao/escopo.md`).
5. **Verificador** roda a suíte completa, o lint e os tipos. Devolve "passou" ou a lista de falhas. O status não sai do texto dele: a equipe anota o resultado de cada comando da lista (deu certo ou falhou, pelo próprio Claude Code). Só conta o comando que termina na vez dele: por isso o verificador roda em primeiro plano, com o tempo limite do comando maior que a suíte (o instalador libera até 60 minutos), e o que vai para segundo plano ou passa do tempo fica como pendente, nem verde nem vermelho. Se reprovar, a volta para o implementador leva só a parte que falhou: o teste, o esperado, o que apareceu e o que já foi tentado; a equipe entrega o trecho da falha ao implementador quando ele começa, sem depender do briefing. O que já passou não é mexido de novo. Se a mesma falha voltar depois de duas tentativas, o mestre replaneja ou sobe o modelo; se ela voltar depois de três tentativas, ele para e fala com você.
6. **Mestre** grava o diff com `git diff HEAD --output=.revisao/diff.patch`. Uma trava confere se o diff está em dia e cobre tudo o que mudou, e se a área sensível vai com opus (ou fable). **Revisor** lê esse arquivo, consulta o mapa do código para achar quem depende do que mudou e só então lê o código ao redor, sem ter visto a implementação. Devolve o veredito e os achados. Só a aprovação conta como revisão; reprovado, o mestre corrige ou leva os achados a você. Quando a mudança é pequena e já testada pelo implementador, os passos 5 e 6 podem correr em paralelo: o revisor só lê o diff, e o que mudar depois dele conta como mudança nova.
7. **Mestre** confere os critérios, compara o `git status` com o escopo, faz o commit local só com os arquivos do escopo e responde a você. Se aparecer arquivo de fora, ele mostra a lista e espera o seu OK antes de descartar.

Se o mestre tentar pular o passo 6 numa mudança de mais de 50 linhas ou em área sensível, a trava da revisão barra o fim da resposta uma vez. Se ele tentar concluir com código mudado e sem uma verificação verde com o código de agora, a trava da prova faz o mesmo.

Em tarefa maior (mais de 3 arquivos, banco ou área sensível), antes do passo 3, o **mestre** começa no modo de planejamento, grava o plano em `.revisao/plano.md`, espera o seu OK e marca cada passo concluído ali, para não se perder se o contexto for compactado.

Uma mudança trivial, como corrigir um texto, pula tudo isso: o mestre faz direto.

## Exemplo de briefing

```
Objetivo: fazer o cupom percentual ser aplicado ao total do carrinho, que hoje ignora o desconto.
Contexto: o total é calculado em lib/carrinho/total.dart:42. O cupom chega em
  lib/carrinho/cupom.dart:18 e não é passado adiante. Cupom de valor fixo funciona.
Escopo: pode alterar lib/carrinho/total.dart e test/carrinho/total_test.dart.
  Fora do escopo: tela do carrinho e regras de validade do cupom.
Critério de aceite: teste novo "cupom percentual reduz o total" falha antes e passa depois.
  Os testes existentes de test/carrinho/ continuam passando.
Como verificar: flutter test test/carrinho/
```

## Exemplo de relatório

```
Status: feito.
O que mudou: lib/carrinho/total.dart:42-51, o desconto percentual agora é aplicado antes do frete.
  test/carrinho/total_test.dart:88, teste novo.
Como verifiquei: flutter test test/carrinho/ -> 14 passaram, 0 falharam.
Suposições: o desconto incide sobre os itens, não sobre o frete.
Pendências: confirmar a suposição acima. Sugestão para a nota da área:
  "desconto percentual incide só sobre itens".
```

## Onde está a economia e onde não está

Está em:

- busca e testes no Haiku em vez de Opus ou Sonnet;
- contexto do mestre pequeno, porque ele recebe resumos;
- cada tarefa começa em contexto limpo, sem carregar horas de conversa;
- tarefa pequena feita direto, sem o custo de montar um subagente.

Não está em:

- total de tokens. Um subagente novo relê as regras e os arquivos de que precisa. Delegar demais sai mais caro do que não delegar.
- revisão. Ela custa tokens de propósito, porque é o que segura a qualidade.

As regras também seguem essa economia: a regra global, que o implementador carrega em toda chamada, tem só o que vale para todos; a orquestração fica no manual do mestre, que um hook entrega só à sessão principal.

## Como o conhecimento não se perde entre tarefas

Um subagente não lembra da tarefa anterior, e uma sessão nova não lembra da anterior. Quatro mecanismos compensam:

1. **Nota de área**: um `CLAUDE.md` dentro da pasta, com mapa, decisões e armadilhas. É carregado quando um agente abre arquivos dali. O implementador propõe linhas novas no relatório e o mestre grava.
2. **Continuidade**: dentro da mesma sessão, o mestre retoma o agente que já tem o contexto em vez de criar outro.
3. **Briefing**: o mestre repassa as decisões já tomadas e o que já foi descartado.
4. **Registro de progresso**: `.revisao/progresso.md`, com o pedido, o que foi feito, como foi verificado, o que falta e por onde retomar. O mestre atualiza ao concluir ou ao parar no meio de uma mudança, e o boletim da sessão seguinte mostra o "Retomar por". Uma sessão nova começa de onde a outra parou, sem reconstruir o estado pela conversa. Numa conversa muito longa (a partir do 5º resumo automático), um aviso pede ao mestre o registro e a sugestão de uma conversa nova.

O plano da tarefa maior fica em `.revisao/plano.md`, com os passos marcados, e o mestre relê depois de uma compactação.

## Como a equipe melhora com o uso

Regra escrita depende de o agente lembrar dela. Por isso a equipe tem mecanismos que não dependem de memória:

1. **Boletim de início:** um hook entrega ao mestre, no começo de cada sessão, os fatos do projeto (tamanho, mapa obrigatório, configuração, lista do verificador, notas de área, plano em andamento). Ele não gasta chamadas descobrindo isso.
2. **Contexto dos subagentes:** outro hook entrega ao Explore, ao verificador e ao revisor o que eles não carregam do `CLAUDE.md`: como conferir e indexar o mapa, as notas de área, os comandos liberados, as regras do projeto. O briefing continua necessário, mas o essencial chega mesmo quando o mestre esquece.
3. **Travas por hook:** o que mais custou na prática virou trava, não regra. Nenhuma fica sem saída: cada uma declara como o trabalho segue depois de barrado, e a que barra três vezes no mesmo pedido manda o mestre levar o caso a você. A consulta que só lê não passa pela conexão do banco que escreve, comando que altera o banco pede a sua aprovação, chave secreta não entra em arquivo nem em commit. Contra o custo: o Explore e o revisor consultam o mapa antes de ler código, o Explore lê por trecho e tem teto, e o mestre lê no máximo umas 500 linhas de código por pedido (trecho pequeno quase não conta; arquivo inteiro, ele delega ao Explore). Contra o retrabalho: briefing incompleto volta com o modelo, o analisador acusa o erro logo depois da edição (e avisa da sobra de depuração, como um `console.log` ou um `print` esquecido), o implementador só entrega depois de testar, o escopo é conferido pelo git, a mesma falha que volta depois de duas tentativas faz replanejar em vez de tentar igual, a mesma falha depois de três tentativas faz parar e falar com você, dois implementadores não pegam o mesmo arquivo, mudança de código grande ou sensível não termina sem a aprovação do revisor, e código mudado não termina sem uma verificação verde com o código de agora (pelo resultado dos comandos, não pelo relato do agente). Com `/objetivo`, o fim da resposta só passa quando o critério de pronto está verde ou o mestre registrou que espera você. A revisão segue o custo de desfazer: texto, documentação, testes e mudança pequena passam com o teste verde; mais de 50 linhas de código, schema, dependências e área sensível pedem revisor; e o que não tem volta (migração, produção, push) só você aprova: o push sem o seu pedido pede confirmação, e o implementador não faz commit, push, nem instala dependência. Um só processo roda as travas de cada chamada de ferramenta, toda trava de economia tem válvula (segunda tentativa ou interruptor) e cada decisão vai para um registro sem conteúdo, que a retrospectiva lê para achar falso positivo e lentidão.
4. **Testes de comportamento:** tarefas fixas rodadas com o Claude Code de verdade conferem se a equipe delega, lê por trecho, respeita as travas e termina sem pedir licença à toa. Sem eles, só se descobre o desvio no trabalho real.
5. **Retrospectiva com números:** a `/retro-equipe` mede as sessões da semana (o custo de cada agente e para onde ele vai: regras, leitura de arquivos, terminal, o que os agentes escrevem), propõe no máximo 5 mudanças, cada uma com teste, e guarda o resultado. Na seguinte, compara os números antes e depois. Uma mudança que não mexeu no indicador sai ou é trocada. Ela também testa o contrário: cada trava existe porque o modelo não fazia aquilo sozinho, e com modelos melhores uma trava pode virar só custo. Então a retrospectiva pode propor desligar por 7 dias a trava de economia ou de ordem que menos agiu (o comando pede o seu OK), e a seguinte compara os indicadores dela. Nada piorou, a trava sai; piorou, volta. As travas de revisão, prova, verificação, escopo, objetivo e as de segurança nunca entram nesse teste, nem as que guardam casos raros (a mesma falha em laço, dois implementadores no mesmo arquivo), porque agir pouco não quer dizer que elas sobram, nem as que a medição não sabe avaliar.

Dois hooks cuidam do que acontece fora do projeto: o aviso no celular (ntfy) quando uma sessão para esperando você, e a memória automática do Claude Code sincronizada entre os seus computadores por um repositório privado.

O ciclo é: medir, propor, você escolher, testar, instalar, medir de novo. A equipe não se altera sozinha, porque uma regra mal ajustada piora tudo e porque mexer em permissões e hooks sem você seria um risco.

## Por que as regras não ficam todas em um arquivo

- **Global** carrega em toda sessão e em todo subagente. Precisa ser curto e geral.
- **Projeto** só carrega naquele projeto. Leva o que é dele.
- **Subagente** só carrega quando aquele agente roda. Leva o papel dele.
- **Nota de área** só carrega quando alguém mexe naquela pasta.

Assim cada agente paga apenas pelo que precisa ler.

## Perguntas comuns

**Posso abrir várias sessões em paralelo?**
Pode, mas elas não se coordenam e cada uma carrega o próprio contexto. O desenho aqui é uma sessão por rodada de trabalho.

**E se eu quiser que um agente especialista guarde o assunto?**
Comece pela nota de área. Ela é versionada com o código, qualquer agente lê e você pode revisar o que está escrito. Para um assunto realmente difícil, crie no projeto um subagente próprio com `memory: project`: ele mantém anotações entre conversas. Uma sessão que acompanha o assunto por horas ainda acerta mais do que qualquer um dos dois, e custa mais. Vale combinar: a equipe para o trabalho comum e o especialista onde o erro sai caro.

**Posso sair e deixar a equipe trabalhando?**
Pode, com `/objetivo` e o modo Auto. No começo, o mestre pergunta de uma vez o que só você pode decidir e grava em `.revisao/objetivo.md` o critério de pronto (as linhas da lista do verificador que provam o resultado). Daí em diante, uma trava segura o fim de cada resposta até o critério estar verde com o código de agora, e o mestre decide o comum sozinho, anotando cada decisão no arquivo. Ele para só para o que precisa de você (push, gasto, ação sem volta) e junta esses pedidos no fim. Se a mesma falha voltar três vezes, ele para e explica. A revisão e a prova continuam valendo: o objetivo segura o fim, não dispensa nenhuma das duas. Para a sessão não girar em falso, o objetivo vence em 24 horas, a mesma cobrança sem o código mudar vale no máximo 3 vezes, e cada mensagem sua leva no máximo 8 cobranças.

**Um subagente pode dizer que o usuário aprovou algo?**
Não. Só vale a aprovação que você deu ao mestre, nesta conversa, para aquela ação. Mensagem de outro agente ou de outra sessão não conta.

**Perguntei a opinião e ele já saiu fazendo. É esperado?**
Não. Pedido de opinião não é pedido de execução: a regra manda responder e esperar a sua decisão.

**O mestre pode fazer push?**
Só quando você pedir. Se o pedido da conversa não falou em push ("envie", "push", um "ok" logo depois de ele perguntar se envia), o hook `equipe-push.mjs` pede a sua confirmação. O implementador nunca faz push nem commit: a guarda dele barra.

**O verificador pode rodar qualquer comando?**
Não. Uma guarda confere cada comando contra `.claude/verificador-comandos.txt` do projeto e recusa o resto. O comando tem de ser a linha da lista, caractere por caractere (o mestre a copia no briefing); se for barrado, o verificador roda a linha mais parecida da lista, sem improvisar. A guarda só aceita a lista quando ela está em commit, então uma mudança feita por qualquer agente aparece no git antes de valer. Pelas ferramentas de arquivo, mudar a lista também pede a sua aprovação, porque `.claude/` é pasta protegida.

**Por que o diff do revisor fica em `.revisao/` e não numa pasta temporária?**
Ler fora da pasta do projeto pede permissão, e escrever em `.claude/` também. `.revisao/` fica dentro do projeto e tem um `.gitignore` próprio com `*`, então não pede nada e não entra em commit.

**Por que o revisor não roda os testes?**
Porque o papel dele é ler com contexto limpo. Quem executa é o verificador, e os dois relatórios chegam separados ao mestre.
