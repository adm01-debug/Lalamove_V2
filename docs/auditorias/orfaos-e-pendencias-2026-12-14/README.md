# Auditoria Lalamove V2 — 14/12/2026: o que falta no sistema, órfãos religados e bloqueios

Base: `main` em `40f4d89` (14/12, 02:44 UTC). Somente leitura no banco de produção: **nenhum MCP desta sessão
aponta para `iecgydonctmabiijadsf`**, então o estado do banco foi conferido só nas migrations do repositório.
Toda afirmação traz arquivo:linha, comando ou id de run/deploy. Sem isso, está marcada **NÃO VERIFICADO**.

Arquivos deste diretório:

| Arquivo | O que tem |
|---|---|
| [`itens.csv`](itens.csv) | Os 892 itens de plano × código, com status revalidado em 14/12 e o status depois dos merges da sessão |
| [`orfaos-arquivos.csv`](orfaos-arquivos.csv) | Os 11 arquivos órfãos de `src/`, com categoria, evidência e destino |
| [`orfaos-exports.csv`](orfaos-exports.csv) | Os 378 exports sem consumidor, um por linha, com categoria A/B/C/D, evidência e destino |
| [`rotas-sem-menu.csv`](rotas-sem-menu.csv) | Rotas registradas sem link nem item de menu |
| [`eventos-github.md`](eventos-github.md) | Os 56 eventos recebidos na sessão (54 do GitHub e 2 checagens agendadas), cada um com o JSON e o que foi feito |
| [`anexos/`](anexos/) | Relatórios brutos por área (A a J, R) e o script do scan de órfãos |

---

## 1. O que falta no sistema (14/12)

**675 itens abertos de 892.** Desses, **140 dependem de você**: 130 aguardam ação sua (credencial, segredo,
painel, aprovação) e 10 são regras de negócio sem definição. Outros 26 são do Bitrix24, que você decidiu
descomissionar. Resolvidos: 214, mais 3 mergeados hoje com o deploy ainda pendente.
Lista completa: [`itens.csv`](itens.csv).

### 1.1 Por tipo

| Situação | Itens |
|---|---:|
| Existe, mas falta ligar ou terminar de ponta a ponta | 189 |
| Planejado e nunca iniciado | 177 |
| Parado esperando você (credencial, segredo, painel, aprovação) | 130 |
| Implementado com falha | 78 |
| Não verificável daqui (depende do banco ou painel de produção) | 37 |
| Bitrix24 (descomissionar) | 26 |
| Código morto a remover | 25 |
| Regra de negócio indefinida (decisão sua) | 10 |
| Iniciado e abandonado | 3 |
| **Total aberto** | **675** |
| Mergeado hoje, deploy pendente | 3 |
| Resolvido | 214 |

### 1.2 Por gravidade (só abertos)

| Gravidade | Itens |
|---|---:|
| Crítica | 17 |
| Alta | 97 |
| Média | 273 |
| Baixa | 288 |

### 1.3 Por área (só abertos)

| Área | Itens |
|---|---:|
| Telas e UX | 200 |
| Integrações (Lalamove, Zapp/WhatsApp, n8n, Bitrix24, mapas) | 129 |
| Dados e banco | 64 |
| Documentação desatualizada | 62 |
| Funções do servidor (edges) | 59 |
| Segurança, LGPD e acesso | 59 |
| Testes | 46 |
| Infra, CI e deploy | 31 |
| Regras de negócio | 25 |

### 1.4 O que mais pesa no negócio

> **Correção (23/12/2026):** o projeto que serve a produção é o `lalamove-v2` (`prj_RNi6mWRC2uXguu4HqiWhliR9Xhzv`, dono do domínio `lalamove-v2.vercel.app`), e não o `lalamove-v2-pro`. O bloqueio de 14/12 descrito no item 1 abaixo afetou o `lalamove-v2-pro`; desde 21/12 ele está com `live: false` e cancela os deploys, enquanto o `lalamove-v2` publica a `main` (ex.: `3f7dbaf`, READY). Onde este documento chama o `lalamove-v2` de "projeto antigo" que não serve nada, leia o contrário. Não pause nem desconecte o `lalamove-v2`. Fonte: `docs/agentes/deploy.md`.

1. **Deploy de produção travado agora.** Desde 14/12 às 00:05 UTC, todo deploy do projeto `lalamove-v2-pro`
   na Vercel sai `BLOCKED`, de todos os agentes, inclusive o da `main` (`dpl_51khn2GJ5EqeyFUYXJzgrVDLADwV`,
   commit `40f4d89`). A produção continua no deploy `dpl_AuNgdjPt9a521mXYrvu5vfTt7GQ8` (commit `84cb1cc`, de
   13/12 às 16:48 UTC), e nada mergeado depois disso chegou ao ar. Evidências: o projeto foi alterado às
   00:05:41 UTC (`updatedAt` de `get_project`), e os deploys bloqueados nem começam o build (`buildingAt` igual a
   `ready` igual a `createdAt`). Os outros projetos do time (`promo-brindes-v1`, `visao-v2`, `zapp-web-v2`,
   `estoki-v2`) registraram deploys no mesmo intervalo (`list_user_events` do time, 02:44–02:53 UTC; o estado
   final deles não foi conferido). A API não mostra qual campo mudou
   (**NÃO VERIFICADO**). Mexer nisso é infra, então depende de você.
2. **Fila do GitHub Actions quase parada.** Às 02:55 UTC havia 25 runs na fila e 0 rodando
   (`gh api repos/adm01-debug/Lalamove_V2/actions/runs?status=queued`). Ao longo da sessão, só um run rodou por
   vez, com cerca de 50 min cada. Por isso as PRs levam horas para receber os 7 checks obrigatórios, e o deploy
   das edges (#1020 e #1021) está parado na fila: runs `49198946878` e `49200478343`. A causa provável é o limite
   de minutos ou de concorrência da conta (**NÃO VERIFICADO**: a cobrança não aparece pela API).
3. **Segredos vazados ainda válidos** (item 262: QA-001 e outros). A chave HMAC da Lalamove, o JWT/`service_role`,
   o PAT `sbp_`, o DistanceMatrix e senhas ficaram expostos no histórico enquanto o repositório era público.
   O repositório já está privado, mas as chaves só deixam de valer quando você as rotaciona.
4. **Alertas multicanal nunca entregues** (item 263: DT-01 e outros). Faltam os segredos de canal (Evolution,
   Resend, Slack). Sem eles, os alertas de atraso e incidente não chegam a ninguém.
5. **Integração Zapp/WhatsApp com o motorista não construída** (itens 266–268 e 346–354, todos críticos). Falta
   decidir o número dedicado à logística (MSG-002), conectá-lo no Zapp (MSG-003) e cadastrar os segredos
   (MSG-087). Do lado do código, ainda não existem a geração de chave `zik_`, a edge `integration-messages`, o
   worker de entrega e o `send-text`.
6. **`pause_cron_job` e `resume_cron_job` agendam SQL arbitrário** (item 786: C-banco §3.1). São funções
   `SECURITY DEFINER` sem `search_path`, sem checagem de papel e sem `REVOKE`. É o único crítico de código que não
   depende de você, mas a correção exige migration em produção, então precisa da sua aprovação.
7. **`job-worker` aberto a qualquer usuário logado** (item 761: B-EDGE-13). **Corrigido no código** pela
   [#1020](https://github.com/adm01-debug/Lalamove_V2/pull/1020), mergeada às 02:30 UTC, mas o deploy da edge está
   na fila. Depois do deploy, a função só aceita `DISPATCHER_KEY` ou `service_role`. Se a `DISPATCHER_KEY` não
   existir em produção, o agendador para de disparar jobs (**NÃO VERIFICADO**).

### 1.5 O que falta por área (resumo para o dono)

Resumo de cada área feito por um agente a partir do [`itens.csv`](itens.csv) (workflow `wf_a3ad840f-8f1`, 5 agentes). A coluna **IDs** permite achar o item completo no CSV.

#### Telas e UX

Nas telas do sistema há 200 itens abertos. 13 estão implementados com falha e 9 têm severidade alta. Os mais graves envolvem dinheiro e confiança. Um pedido pode ser cobrado pela Lalamove sem ficar gravado aqui, e o operador recebe só um erro genérico, sem o número do pedido. Outro problema: botões de excluir e bloquear mostram "sucesso" sem gravar nada, e o envio em lote por WhatsApp manda o aviso de coleta para o cliente, quando deveria ir para o fornecedor. Painéis de motoristas, relatórios e alertas mostram números fixos ou inventados, e quando a busca falha os relatórios exibem zero no lugar de um erro, o que leva a decisões com base em dado falso. Por fim, 12 itens dependem só de você: guardar o rascunho do pedido (questão de LGPD), poder compartilhar o link de um pedido, ficar com um único botão Voltar no celular (decisão U2) e definir quem pode mexer nas telas de token da Lalamove.

Abertos por situação: nunca iniciado 88 · falta ligar/terminar 75 · com falha 13 · esperando você 10 · código morto 10 · decisão de negócio 2 · abandonado 2.

| IDs | Item | Por que pesa | Depende de |
|---|---|---|---|
| F-5 | Pedido cobrado na Lalamove e não gravado aqui aparece como erro genérico | Se a Lalamove cobra o pedido e o sistema não consegue gravá-lo, o operador vê só um erro genérico, sem o número do pedido. Ele pode tentar de novo e pagar a mesma entrega duas vezes. O motivo de recusa da cotação também não aparece, e um cancelamento que deu certo só em parte é mostrado como sucesso. | código |
| G-04 | Botões de excluir/bloquear/aprovar mostram sucesso e não gravam nada | O operador ou gerente exclui um incidente ou bloqueia/aprova um motorista, vê 'sucesso' e nada muda. Um motorista que devia estar bloqueado continua ativo, e a equipe acha que o problema foi resolvido. Detectar a falha e avisar 'sem permissão' é trabalho de código. Quem pode excluir é decisão sua. | código |
| A-FE-06 | Envio em lote por WhatsApp manda aviso de coleta para o cliente | O cliente final recebe uma mensagem que devia ir para o fornecedor ('motorista a caminho para a coleta'). Isso confunde o cliente, passa imagem de desorganização e o fornecedor fica sem o aviso. | código |
| A-FE-08 | Recursos 'Guardian' do pedido não aparecem na tela | O selo 'Falta comprovante de entrega', os dados do fornecedor e o limite de parada configurado nunca aparecem. O card mostra sempre '15 min · notificação manual'. A operação não vê qual entrega está sem comprovante, e isso pesa em disputa com cliente. | código |
| A-FE-20 | Relatórios escondem falhas e mostram zeros | Se a busca dos dados falha, o relatório mostra '0 entregas', sem aviso e sem botão de tentar de novo. O gestor pode concluir que a operação parou ou tomar decisão com base em número errado. | código |
| A-FE-09, A-FE-10, A-FE-12 | Indicadores fixos ou inventados em Motoristas, alertas preditivos e Analytics | Os cards de motoristas mostram sempre as mesmas variações (+5,2%, +12,5%, −8,3%, −15,2%). A 'Probabilidade X%' dos alertas vem de uma fórmula sem base, e a seta do tempo de entrega aponta sempre para baixo, mesmo quando piora. O painel passa sensação de controle sem refletir a realidade. | código |
| F-15, G-07 | Telas mostram ações que o papel do usuário não pode executar | O operador vê os botões 'trocar motorista' e 'bônus', clica e recebe um erro sem explicação. O gerente abre as telas de token da Lalamove e as ações principais dizem 'sem permissão'. Isso gera retrabalho e chamados. Você precisa decidir se libera essas ações para o papel ou se elas ficam só para gerente/admin. | você |
| A-FE-02, A-FE-03 | Menu, atalhos e botão flutuante oferecem telas proibidas ao papel | Visualizador e operador veem 'Configurações', Aprovações, Alertas e Incidentes em 5 lugares do menu, nos atalhos de teclado e no botão flutuante. Ao clicar, caem em 'sem permissão'. A equipe fica frustrada e perde tempo. | código |
| UX-120 | Rascunho retomável do novo pedido (U4, LGPD) | Se a janela fecha por engano, o operador perde o pedido inteiro que estava digitando e precisa começar de novo. Como o rascunho teria dados pessoais guardados no navegador, a decisão é sua. | você |
| UX-125 | Sair de tela de configuração pelo menu perde alterações sem aviso | Ao clicar em outro item do menu numa tela de configuração com mudanças não salvas, tudo se perde sem aviso. Hoje só fechar a aba e o botão Voltar estão protegidos. É retrabalho e risco de deixar uma configuração pela metade. | código |
| UX-146 | Pedido sem link próprio (U3) | Não dá para mandar a um colega o link de um pedido específico. Clicar num resultado da busca geral abre só a lista, não o pedido. Isso atrasa o atendimento e a passagem de casos entre pessoas. A decisão U3 é sua. | você |
| A-FE-21 | Central de Segurança mede a conta de quem abre, não o sistema | O 'score de segurança' reflete a conta de quem abriu a tela, não a segurança do sistema. Ele aparece baixo enquanto carrega e trata falha como 'sem atividade'. A empresa pode se achar protegida, ou em risco, sem motivo real. | código |

#### Integrações

A área de integrações tem 129 itens abertos. O maior bloqueio é o WhatsApp do motorista: do nosso lado está quase tudo pronto, mas o Zapp ainda não tem a "porta de entrada" que recebe e envia essas mensagens. Também faltam as chaves e um número de WhatsApp só para a logística. Enquanto isso, nenhum aviso de coleta, chegada ou comprovante chega ao motorista, e as respostas dele não voltam ao sistema. 41 itens esperam ação sua: cadastrar chaves (Zapp, Mapbox, alertas), registrar o endereço que a Lalamove usa para avisar mudanças de status, refazer o login do portal da Lalamove e escolher o provedor de SMS. Há ainda defeitos que só se resolvem com código: a troca, o favoritar e o bloqueio de motorista usam a identificação errada, o mapa ao vivo não recebe a posição real do motorista, e os botões de cupom e frota sempre dão erro. Os 17 itens do Bitrix24 são só para desligar, sem investir mais nada. O fluxo completo de pedido nunca foi provado com um pedido real em produção.

Abertos por situação: esperando você 41 · falta ligar/terminar 27 · não verificável 25 · Bitrix24 (desligar) 17 · nunca iniciado 15 · com falha 3 · código morto 1.

| IDs | Item | Por que pesa | Depende de |
|---|---|---|---|
| MSG-021, MSG-033, MSG-039, MSG-040 | Zapp sem a porta de integração (tabela de clientes, edge de mensagens, worker de entrega, envio de texto) | Hoje toda tentativa de mandar WhatsApp ao motorista falha: o Lalamove chama uma rota que não existe no Zapp. Sem ela o motorista não recebe aviso de coleta, briefing nem lembrete, e a operação depende de ligação manual. | código |
| MSG-087, MSG-101 | Chaves do Zapp não cadastradas e envio ainda em modo de teste | Mesmo depois que o Zapp estiver pronto, nenhum WhatsApp sai sem as 3 chaves. O motorista também não recebe o resumo da coleta enquanto o envio estiver em modo de teste. | você |
| DT-01, AI-B29, P-15-CANAIS, GM-074 | Alertas multicanal nunca entregues (nenhum canal de WhatsApp, e-mail, Slack ou SMS configurado) | Nenhum alerta chega a ninguém: atraso, motorista chegando e problemas no pedido passam em silêncio. O aviso de "motorista chegando" nunca foi testado de ponta a ponta. | você |
| DT-27 | Lalamove quase não avisa o sistema quando um pedido muda de status | Sem registrar o endereço de aviso na conta Lalamove, o sistema não fica sabendo que o pedido foi aceito, coletado ou entregue. O painel mostra situação desatualizada para a equipe e para o cliente. | você |
| QA-074, QA-075, QA-076, PR-486-487 | Atualização automática de status dos pedidos ainda não ligada em produção | A tradução de status já foi corrigida, mas falta ativar a rotina a cada 10 minutos e você aprovar a correção dos pedidos antigos presos. Até lá, pedidos podem ficar parados num status errado. | você |
| AI-B27 | Sistema manda a identificação interna do motorista em vez da usada pela Lalamove | "Trocar motorista" e "favoritar/bloquear motorista" podem falhar ou atingir o motorista errado. Isso pode bloquear um bom motorista ou manter um ruim. | código |
| F-1 | Mapa ao vivo sem a posição real do motorista | O mapa ao vivo, a previsão de chegada e os alertas de motorista parado ou fora da rota trabalham sem dado real. A equipe não enxerga atrasos a tempo de avisar o cliente. | código |
| MSG-015, MSG-016, MSG-052, MSG-064 | Zapp não devolve ao sistema o status da mensagem nem a resposta do motorista | O receptor do nosso lado está pronto, mas o Zapp não envia nada de volta. O painel não sabe se o motorista recebeu ou leu o aviso, e as respostas dele (texto, foto, localização) se perdem. | código |
| MSG-002, MSG-003, MSG-066 | Decidir e conectar um número de WhatsApp só para a logística, com fila própria | Sem um número dedicado, um bloqueio do WhatsApp por excesso de envios a motoristas derruba também o atendimento comercial. Sem fila própria, as mensagens de motoristas se misturam às de clientes. | decisão sua |
| QA-147, MSG-090, MSG-120, MSG-122 | SMS de contingência sem provedor contratado | O código que cai para SMS quando o motorista não lê o WhatsApp está pronto, mas nenhum SMS sai sem um provedor contratado e configurado. Motorista sem WhatsApp fica sem aviso. | decisão sua |
| QA-067 | Acesso ao portal da Lalamove nunca se renova sozinho | Carteira, extrato, cupons e frota da Lalamove param de atualizar até alguém refazer o login ou religar o coletor na sua máquina. O controle financeiro do frete fica cego. | você |
| AI-14-golive, GM-099, MB-093 | Nenhum pedido real acompanhado de ponta a ponta em produção | Não há prova de que endereço, cotação, rota, previsão de chegada, avisos e comprovante funcionam com um cliente de verdade. O primeiro problema pode aparecer direto para o cliente. | você |

#### Segurança e banco

Nas áreas de segurança e banco há 123 itens abertos. 32 deles esperam uma ação sua, e 6 são de gravidade crítica. O risco mais sério é que chaves de acesso vazadas em novembro continuam valendo: quem tem essas chaves pode ler e alterar dados e criar pedidos na Lalamove. Também há falhas no próprio sistema: qualquer conta logada consegue aprovar motorista, mandar aviso para números que ela mesma escolhe e, se o banco for recriado do zero, mexer em auditoria e na fila de tarefas. A troca de mensagens com motoristas pelo Zapp ainda não funciona, porque faltam a chave, a fila e o retorno de status do lado do Zapp. Ninguém confirmou que existe backup diário nem que ele pode ser restaurado. Por isso, hoje não se sabe se dá para recuperar dados depois de um erro grave.

Abertos por situação: esperando você 32 · com falha 25 · falta ligar/terminar 24 · nunca iniciado 24 · não verificável 6 · decisão de negócio 4 · código morto 4 · Bitrix24 (desligar) 3 · abandonado 1.

| IDs | Item | Por que pesa | Depende de |
|---|---|---|---|
| QA-001, P-04, PD-ROT-PAT, AI-0.1, PE-1, SC-20, DT-42, GM-010 (+ #264 SC-1, #295 AR-7) | Trocar as chaves de acesso que vazaram (Lalamove, Supabase, PAT, senhas) | As chaves que vazaram em novembro muito provavelmente ainda funcionam. Quem tiver essas chaves pode ler e alterar os dados da empresa e criar pedidos pagos na Lalamove em seu nome. A limpeza do código já foi feita; falta trocar as chaves, e nenhuma troca está registrada. | você |
| I-n8n#2 | Automações do n8n sem senha: uma delas cria pedido pago na Lalamove | Enquanto esses fluxos estiverem ligados, qualquer pessoa que tenha o endereço deles pode disparar a criação de pedido pago na Lalamove, e a conta é sua. Precisam ser desligados na instância do n8n e apagados junto com a saída do Bitrix24. Não foi possível confirmar se estão ativos. | você |
| MSG-022, MSG-037, MSG-051, MSG-030 (itens 347, 349, 352, 386) | Mensagens com motorista pelo Zapp não funcionam: faltam chave, fila e retorno de status | Do lado do Zapp ainda não existem a chave de integração, a função que coloca a mensagem na fila e o aviso de status. Também falta cadastrar o segredo que liga os dois sistemas. Sem tudo isso, nenhuma mensagem para o motorista é aceita, e as respostas e confirmações de entrega não voltam ao sistema. | externo |
| G-06 | Qualquer conta logada aprova ou rejeita motorista, mesmo sem cargo | As funções que aprovam, rejeitam e classificam motoristas não conferem o cargo de quem está usando. Qualquer funcionário, ou até uma conta sem papel definido, pode aprovar motorista direto pelo sistema. Isso fura o controle de quem pode trabalhar para a empresa. Além disso, o perfil só de leitura vê telas que depois dão erro. | código |
| B-EDGE-14 (família QA-109) | Fora do horário, usuário comum consegue mandar aviso para quem quiser | Quando o pedido de aviso cai no horário de silêncio noturno, o sistema guarda e depois envia com permissão total. Com isso, um usuário comum faz a empresa mandar WhatsApp ou e-mail para números e endereços escolhidos por ele. É risco de spam e de dano à marca em nome da empresa. | código |
| C-banco §3.1 | Funções de agendamento deixam usuário logado programar comandos no banco | Duas funções de pausar e retomar tarefas agendadas não conferem quem chama. Se o banco for recriado a partir do repositório, qualquer usuário logado pode agendar um comando que roda com poder total sobre os dados. Isso equivale a entregar o controle do banco. A verificação automática não pega esse caso, e o estado na produção não foi verificado. | código |
| G-01, C-banco §1.1, §1.2 (itens 777, 778) | Recriar o banco devolve 'acesso total' a todo usuário logado em auditoria, fila e flags | Uma migração antiga ainda cria regras que deixam qualquer usuário logado ler e alterar a auditoria, a fila de tarefas, as regras de risco e as configurações. Ela também dá papel de admin a quem não tem papel. As correções posteriores nunca apagaram essas regras. Num teste ou numa recuperação de desastre, o sistema volta aberto. | código |
| G-03 | O segundo fator de login (MFA) só é cobrado na tela, não no banco | O banco aceita um admin que entrou só com senha para mexer em configurações de segurança, lista de IPs e pedidos de troca de senha. Quem roubar apenas a senha de um admin altera tudo direto pelo sistema, sem passar pelo código do celular. Além disso, gerentes veem dados de segurança que não deveriam ver. | código |
| QA-061 | Tarefa travada volta para a fila sem contar a tentativa e é reenviada para sempre | Quando uma tarefa trava, ela volta para a fila sem registrar que já tentou. Uma tarefa que sempre trava é refeita sem parar e entope a fila. Com isso, atrasam avisos, sincronizações e outras rotinas da operação. A correção é uma mudança no banco, e aplicá-la depende de você. | código |
| QA-126, QA-129, PR-537 | Alertas de chegada na coleta e na entrega não disparam em parte dos status | O gatilho de localização ignora os status 'pendente na coleta' e 'em entrega'. Nesses casos não sai o alerta de que o motorista chegou. A equipe e o cliente perdem visibilidade justamente na hora da coleta e da entrega. A correção é uma mudança no banco, e aplicá-la depende de você. | código |
| SC-15, SC-D8, SC-16 (itens 273, 403) | Backup diário sem confirmação e restauração nunca testada | Nada no projeto comprova que existe backup automático. Também não há passo a passo nem teste de restauração. Se houver um erro grave ou perda de dados, hoje não se sabe se dá para recuperar, nem de quando seria a cópia. Confirmar o plano no painel do Supabase e fazer um teste de restauração depende de você. | você |
| MB-002, MB-088, MB-003, MB-089 (itens 271, 272) | Token de mapa (Mapbox) aberto a qualquer site e servidor usando o token público | O token público do Mapbox aceita uso de qualquer site, então terceiros podem gerar cobrança na conta da empresa. O servidor também usa esse mesmo token público por falta de um token próprio, o que limita a busca de endereço. As duas coisas se resolvem no painel do Mapbox. | você |

#### Edges, CI/infra e testes

Nesta área ficam as peças que conversam com a Lalamove, com o motorista e com os alertas internos. Hoje 17 delas estão implementadas com falha, e outras 44 estão só pela metade. As falhas que mais pesam são silenciosas: a chave da Lalamove pode ser revogada sem ninguém ser alertado, o cancelamento feito pelo painel não avisa o motorista, pedido agendado não gera lembrete e um papel de acesso vencido continua abrindo funções do servidor. Há 27 itens parados esperando o senhor: chaves de envio de e-mail e de IA, credenciais de teste (sandbox) da Lalamove, um ambiente de testes separado (hoje os testes rodam contra o banco e a conta reais), um monitor externo de site no ar e o prazo de 31/12 para aposentar a versão antiga da integração. Os números de qualidade também enganam: a cobertura de testes que aparece como 51% é, de verdade, cerca de 27,7%, e os testes de permissão e de login em duas etapas (MFA) são pulados no CI. Na prática, a operação pode parar ou deixar cliente e motorista sem aviso, e quem deveria saber só descobre quando alguém reclama.

Abertos por situação: falta ligar/terminar 44 · esperando você 27 · nunca iniciado 26 · com falha 17 · código morto 9 · Bitrix24 (desligar) 6 · não verificável 4 · decisão de negócio 3.

| IDs | Item | Por que pesa | Depende de |
|---|---|---|---|
| AI-B19, DT-06 | Aviso da Lalamove (webhook) só é confirmado depois de todo o processamento | Quando a Lalamove avisa uma mudança no pedido, o sistema só responde depois de avaliar o motorista e mandar as notificações. Se essa etapa demorar, a Lalamove pode entender como falha e desligar o endereço de avisos. Aí o painel deixa de receber status de todas as entregas. Severidade alta, não implementado. | código |
| D-2.1-E28, D-2.2-A3 (item 808) | Chave da Lalamove revogada aparece como 'Lalamove indisponível', sem alerta crítico | Se a credencial da Lalamove for revogada, o sistema mostra só 'Lalamove indisponível' e continua tentando à toa. A equipe espera a Lalamove 'voltar' quando precisava trocar a chave, e ninguém recebe alerta. Enquanto isso, nenhum pedido novo sai. Severidade alta, implementado com falha. | código |
| F-4 | Cancelamento feito pelo painel não avisa o motorista nem gera alerta | Quando o operador cancela um pedido pelo painel, o motorista não é avisado e pode ir até o local de coleta à toa. Isso gera custo, atrito com o motorista e risco de cobrança indevida. Também ninguém da equipe é alertado. Severidade alta, implementado com falha. | código |
| G-09 | Controle de acesso do servidor aceita papel vencido e login com assinatura não confirmada | Quem teve o acesso vencido continua conseguindo usar as funções do servidor. Além disso, o acesso passa mesmo quando a assinatura do login não é confirmada. É uma brecha de segurança: pessoas que não deveriam mais ver ou mexer em pedidos e dados ainda conseguem. Implementado com falha. | código |
| FE-040, DT-05 | Fim da versão antiga (v1) da integração em 31/12/2026 sem plano de migração | Faltam 17 dias para a data de desligamento da versão antiga. Sem uma decisão, as integrações que ainda usam essa versão (n8n e outros integradores) podem parar de funcionar na virada do ano. O senhor precisa escolher entre avisar os integradores e migrar, ou adiar a data. Com a saída do Bitrix, parte desse tráfego já some. Severidade alta. | você |
| AI-B8, AI-4.2r | Duas partes do sistema renovam o mesmo acesso UAPI da Lalamove e uma derruba a outra | Duas rotinas renovam o mesmo acesso UAPI à Lalamove ao mesmo tempo, e uma pode invalidar a renovação da outra. Quando isso acontece, as funções que dependem desse acesso caem sem aviso, até alguém perceber. Severidade alta, feito só pela metade. | código |
| AI-2.3 | Pedido pode ser criado com cotação de preço vencida (mais de 4 min) | O sistema não confere de novo o preço quando a cotação já tem mais de 4 minutos. O pedido pode sair por um valor diferente do mostrado ao operador ou ao cliente, com risco direto na margem. O alerta crítico para pedido não gravado já existe; falta decidir e implementar a recotação. Severidade alta. | decisão sua |
| AI-12.6-staging, AI-2.9 (item 292) | Sem ambiente de testes: testes automáticos usam o banco de produção e a conta real da Lalamove | Os testes automáticos rodam contra o banco de dados real, e qualquer teste com a Lalamove usa a conta real. Isso arrisca sujar dados de clientes e gerar pedidos ou custos de verdade. Resolver depende de o senhor aprovar o custo de um ambiente de testes e liberar as credenciais de teste (sandbox) da Lalamove. Severidade alta. | você |
| F-11 | Data de pedido agendado não é salva: lembrete ao motorista e alerta de atraso nunca disparam | Nos pedidos agendados, o horário escolhido não fica gravado. Por isso o motorista não recebe lembrete e ninguém é alertado se houver atraso. O risco é perder a coleta agendada e frustrar o cliente. Implementado com falha. | código |
| F-7, F-8 (item 846) | Motorista bloqueado ou pendente de aprovação não gera notificação; alertas ficam só no painel | Quando um motorista é bloqueado pela regra de risco ou precisa de aprovação, ninguém é avisado por WhatsApp ou e-mail. Outros alertas (endereço, cancelamento) também ficam só na tela. Se ninguém estiver olhando o painel, a entrega segue com motorista de risco ou fica parada esperando uma aprovação que ninguém viu. Implementado com falha ou feito pela metade. | código |
| QA-084 | Alerta de login em aparelho novo não é enviado (falta a chave de e-mail) | Quando alguém entra numa conta por um aparelho novo, o dono da conta não recebe e-mail de aviso. Uma invasão de conta passaria despercebida. O código está pronto; falta o senhor cadastrar a chave do serviço de e-mail (RESEND_API_KEY). Severidade alta. | você |
| DT-02 | Assistente de rotas com IA aparece na tela e sempre dá erro | O botão do assistente de rotas está visível para os usuários, mas sempre falha porque falta a chave da IA. Isso passa a impressão de sistema quebrado. O senhor decide: aprovar o custo por uso e cadastrar a chave, ou desligar o recurso. Severidade alta. | você |

#### Documentação e regras de negócio

Nas camadas de documentação e de regras de negócio há 87 itens abertos: 6 de severidade alta, 38 média e 43 baixa. Os mais graves estão nas regras. O relatório de pontualidade mostra 0% porque o sistema nunca grava o prazo da entrega. Rejeitar um motorista na fila não o tira do pedido. O botão "Reprocessar" da fila de tarefas dá erro para todos os usuários. Um pedido já concluído pode voltar a um status anterior. Uma parte importante depende só do dono: escolher e contratar o provedor de SMS de contingência, definir quem atende as respostas dos motoristas e em que horário, fixar o teto mensal de gasto com SMS e aprovar os textos enviados aos motoristas. A documentação, por sua vez, tem muitos textos desatualizados que dizem "100% pronto" ou "nada feito". Isso leva agentes e o próprio dono a decidir com informação errada, inclusive sobre cerca de 90 PRs fechadas em massa sem prova de que o conteúdo delas está no sistema.

Abertos por situação: nunca iniciado 24 · com falha 20 · esperando você 20 · falta ligar/terminar 19 · não verificável 2 · código morto 1 · decisão de negócio 1.

| IDs | Item | Por que pesa | Depende de |
|---|---|---|---|
| #841 F-2 | Pontualidade/SLA sem prazo: relatório mostra 0% | O sistema não guarda o prazo combinado de cada entrega nem o atraso. Por isso o painel e os relatórios mostram pontualidade 0%, e a gestão fica sem saber se as entregas chegam no horário. Não dá para cobrar fornecedor nem prestar contas ao cliente com esse número. | código |
| #842 F-3 | Aprovar/rejeitar motorista na fila não afeta o pedido nem a Lalamove | Rejeitar ou bloquear um motorista suspeito não o tira da entrega: ele continua com a carga. É um risco direto de perda ou roubo de mercadoria. O dono precisa decidir o que acontece nesse caso (trocar o motorista, cancelar o pedido ou bloquear o motorista na frota) para a regra ser implementada. | decisão sua |
| #857 G-05 | Fila de tarefas: gerente vê a lista vazia e 'Reprocessar' falha para todos | Quando uma tarefa automática falha (aviso, sincronização), ninguém consegue reprocessá-la pela tela: o botão dá erro para todos. O gerente nem vê a lista. Tarefas travadas ficam paradas sem ninguém perceber. | código |
| #283 MSG-004 | Escolher e contratar o provedor de SMS de contingência | O sistema já sabe enviar SMS, mas não há provedor contratado. Quando o WhatsApp do motorista falha, nenhuma mensagem de reserva sai, e avisos de coleta, cancelamento ou atraso podem não chegar. | você |
| #284 MSG-005 | Definir equipe, horário e plantão para as respostas dos motoristas | Ninguém foi designado para atender o que os motoristas respondem, em que horário nem por qual telefone de plantão. Sem isso, perguntas e problemas na entrega ficam sem resposta. | decisão sua |
| #18 QA-127 | Status do pedido pode andar para trás na sincronização | Só uma parte do sistema impede mudanças de status inválidas. A sincronização com a Lalamove pode fazer um pedido já concluído voltar a 'em andamento'. Isso confunde a operação, os relatórios e o que o cliente vê. | código |
| #847 F-9 | Incidente grave sobe o risco do motorista, mas ninguém é avisado | Quando se registra um incidente grave, o risco do motorista aumenta, mas ele não entra na fila de revisão e nenhum alerta é criado. Um motorista problemático pode continuar recebendo cargas sem que ninguém analise. | código |
| #149 GM-059 | Fornecedor pode receber WhatsApp de atraso sem ter autorizado | O aviso de atraso pode ser enviado ao fornecedor mesmo quando ele não autorizou receber mensagens. Isso desgasta a relação com o parceiro e gera risco de reclamação sobre uso de dados de contato. | código |
| #308 MSG-006, #172 MSG-129 | Teto mensal de gasto com SMS não definido | O teto de gasto com SMS está em zero e o dono ainda não fixou um valor em reais. Além disso, um caminho antigo de envio não registra o custo. Sem esse teto, o gasto com SMS não tem limite nem controle. | você |
| #13 AUD-FECHAMENTO-3WAY | Fechamento em massa de ~90 PRs sem prova de que o conteúdo está no sistema | Em 03/12 cerca de 90 PRs foram fechadas como já incorporadas, mas o método usado não prova isso. Correções que o checklist dá como feitas podem não estar no ar, e é preciso reconferir PR por PR. | código |
| #14 QA-040 | Pedido de 'esqueci a senha' nunca chega ao admin | A tela onde o admin aprova pedidos de troca de senha fica sempre vazia, porque nada cria esses pedidos. Um usuário que perde a senha fica sem acesso até alguém resolver por fora do sistema. | código |
| #863 G-11 | Tela de permissões quase não tem efeito (4 de 45 permissões funcionam) | Marcar ou desmarcar permissões na tela quase não muda o que cada pessoa pode fazer, o que dá falsa sensação de controle de acesso. E desmarcar a permissão errada do admin bloqueia a própria tela de papéis. O dono precisa decidir entre fazer a matriz valer de verdade ou simplificar a tela. | decisão sua |

### 1.6 Reconferência dos mais graves na main 40f4d89

Os 34 itens abertos de gravidade crítica, mais os de gravidade alta "implementado com falha", foram reconferidos no código da `main` atual por 2 agentes que tentaram refutar cada um (mesmo workflow). Resultado: **18 continuam abertos**, 16 não dá para verificar daqui (dependem de segredo, painel ou do repositório do Zapp) e 0 foram resolvidos depois da revalidação.

| n | IDs | Item | Grav. | Veredito | Evidência na main atual |
|---:|---|---|---|---|---|
| 262 | QA-001, P-04, PD-ROT-PAT, AI-0.1, PE-1, SC-20, DT-42, GM-010 | Rotacionar segredos expostos (Lalamove HMAC, JWT/service_role, PAT sbp_, DistanceMatrix, senhas) | critica | não verificável daqui | Depende só do dono (rotação no painel Supabase/Lalamove/PAT). docs/agentes/banco.md:108-111 ainda diz que a chave vazada em 08/11 'muito provavelmente continua válida' e que o dono decidiu não rotacionar em 22/11; :119-122 lista a rotação do JWT secret e do PAT como 'Ainda pendente, ação do dono'. Não é possível ver no código se as chaves foram trocadas. |
| 263 | DT-01, AI-B29, P-15-CANAIS | Alertas multicanal nunca entregues: configurar secrets de canal (Evolution/Resend/Slack) | critica | não verificável daqui | Depende de o dono cadastrar os secrets no projeto iecgydonctmabiijadsf. O código só lê os secrets: send-notification/index.ts:1264-1266 (EVOLUTION_*), :1399 (RESEND_API_KEY), :1479 (SLACK_WEBHOOK_URL), _shared/channels/zapp.ts:330-331 (ZAPP_API_URL/KEY), _shared/channels/sms.ts:253. Sem acesso ao painel nem ao banco de produção não dá para saber se estão preenchidos. |
| 264 | SC-1, SC-D4 | Nenhuma senha hardcoded | critica | não verificável daqui | A parte de código está resolvida: git grep por JWT 'eyJhbGciOiJIUzI1NiIs…' real ou 'sbp_[hex]{30,}' não achou nada, e o guarda roda na CI em .github/workflows/ci.yml:179-180 (check-bundle-secrets.mjs). Só falta a rotação pelo dono (docs/agentes/banco.md:119-122), que não aparece no código. |
| 265 | GM-074 | Teste ponta a ponta de notificação (aproximando/chegou no WhatsApp) | critica | não verificável daqui | O teste ponta a ponta precisa de secret de canal em produção e de um pedido real. Os secrets são lidos em _shared/channels/zapp.ts:330-331 e em send-notification/index.ts:1264,1479, mas a presença deles não aparece no código. Ação do dono em painel/produção. |
| 266 | MSG-002 | Decidir Z1 (número de WhatsApp dedicado à logística) | critica | não verificável daqui | Decisão de negócio do dono. docs/planos/PLANO_MENSAGERIA_MOTORISTAS_ZAPP_SMS_150_ETAPAS.md:74 ainda só traz a recomendação 'Dedicado'. A etapa 2 (:120-123) segue com '[ ] Dono decide e providencia o chip/linha', sem decisão nem data registradas. |
| 267 | MSG-003 | Conectar o número de logística no Zapp | critica | não verificável daqui | A conexão do número de logística é configurada no Zapp, fora deste repositório, e depende do chip da MSG-002, decisão do dono. Nada no checkout mostra esse estado. |
| 268 | MSG-087 | Secrets do Zapp (ZAPP_API_URL/KEY/CALLBACK_SECRET) | critica | não verificável daqui | O código lê os secrets: _shared/channels/zapp.ts:330-331 (ZAPP_API_URL/ZAPP_API_KEY) e zapp-callback/index.ts:36 (ZAPP_CALLBACK_SECRET). Se os secrets estão cadastrados em produção é painel/segredo do dono, e esta sessão não tem acesso a esse banco. |
| 346 | MSG-021 | Zapp: tabela integration_clients | critica | não verificável daqui | A tabela integration_clients fica no repo Zapp_Web_V2, fora deste checkout. Aqui só há o doc docs/integracoes/zapp-lalamove.md:71-74, que continua listando 'integration_clients' em 'Pendente do lado Zapp (outro repositório)'. Ele aponta que segue aberto, mas não prova o estado do outro repo. |
| 347 | MSG-022 | Zapp: geração e rotação de chave zik_ | critica | não verificável daqui | O defeito fica no repositório Zapp_Web_V2, que não está neste checkout (ls /home/user só tem Lalamove_V2). docs/integracoes/zapp-lalamove.md:70-73 ainda lista 'integration_clients, chave zik_' como pendente do lado Zapp. |
| 348 | MSG-033 | Zapp: edge integration-messages | critica | não verificável daqui | A edge integration-messages é do Zapp_Web_V2, fora do checkout. Do lado Lalamove o cliente está pronto e espera ZAPP_API_URL/ZAPP_API_KEY (_shared/channels/zapp.ts:9,330-331: sem eles o canal fica ausente). docs/integracoes/zapp-lalamove.md:71-72 ainda lista 'integration-messages' como pendente. Os secrets de produção não são visíveis. |
| 349 | MSG-037 | Zapp: RPC enqueue_integration_message | critica | não verificável daqui | A RPC enqueue_integration_message pertence ao banco/repo do Zapp, ausente neste checkout. docs/integracoes/zapp-lalamove.md:71 ainda a lista como pendente. |
| 350 | MSG-039 | Zapp: integration-delivery-worker | critica | não verificável daqui | O integration-delivery-worker é do Zapp_Web_V2, fora deste checkout. O único rastro local é docs/integracoes/zapp-lalamove.md:72, que ainda o lista como pendente do lado Zapp. |
| 351 | MSG-040 | Zapp: send-text | critica | não verificável daqui | Do lado Lalamove a chamada continua: _shared/channels/zapp.ts:289 faz post('/messages/send-text') e zapp-lalamove.md:28-29 descreve o mesmo. A rota a implementar fica no Zapp_Web_V2, que não está neste checkout, então não dá para confirmar se ela existe. |
| 352 | MSG-051 | Zapp: trigger de status de integração na outbox | critica | não verificável daqui | O trigger de status na outbox fica nas migrations do Zapp e precisa de aplicação em produção com aprovação do dono. Nada no checkout do Lalamove mostra isso. O receptor local zapp-callback existe (supabase/functions/zapp-callback/index.ts, ledger.ts), mas o emissor não pode ser verificado daqui. |
| 353 | MSG-052 | Zapp: dispatcher integration-callbacks | critica | não verificável daqui | O lado Lalamove existe (zapp-callback/index.ts:36 com HMAC via ZAPP_CALLBACK_SECRET). O dispatcher integration-callbacks fica no Zapp_Web_V2, fora deste checkout; docs/integracoes/zapp-lalamove.md:72 ainda o lista como pendente. |
| 354 | MSG-064 | Zapp: encaminhar inbound ao Lalamove | critica | não verificável daqui | A parte do Lalamove está pronta, como a evidência dizia: supabase/functions/zapp-callback/inbound-exec.ts existe e supabase/config.toml:146-147 tem [functions.zapp-callback] verify_jwt = false. O que falta, o emissor message.inbound, fica no Zapp_Web_V2, fora do checkout. docs/integracoes/zapp-lalamove.md:72-73 ainda cita 'correlação do inbound' como pendente do lado Zapp. |
| 402 | AI-B27 | driverId local (UUID) enviado à Lalamove e à UAPI como driverId/driver_fid | alta | continua aberto | src/hooks/useRecentOrders.ts:49 faz join 'drivers:driver_id' (FK local) e :91 monta driverId = order.driver_id. Esse ID local é enviado como driverId da Lalamove em ChangeDriverBox.tsx:83 → useOrderActionsController.ts:65 ({action:'change-driver', driverId}) e como driverFid em useOrderActionsController.ts:86. O comentário em :79-80 ainda diz que os IDs são iguais. A edge também não traduz: lalamove-api/index.ts:1254,1279 passa body.driverId direto para changeDriver. driver_lalamove_id não é lido em src/ (grep vazio). |
| 732 | A-FE-09 (novo) | Tendências fixas nos cards de Motoristas (+5,2%, +12,5%, −8,3%, −15,2%) | alta | continua aberto | src/pages/drivers/DriverStatsCards.tsx:11-14 ainda tem trend: 5.2, 12.5, -8.3, -15.2 fixos em statItems, renderizados em :46 e :50 via <TrendIndicator value={stat.trend}>. A prop stats só traz total/approved/pending/blocked (:7), sem período anterior. |
| 763 | B-EDGE-14 (família de QA-109) | Silêncio noturno reenfileira destinatários de chamador comum e o worker os entrega como service_role | alta | continua aberto | send-notification/index.ts:217-229 enfileira em job_queue o payload { ...validation.data, metadata } (com recipients) sem checar quem chamou. A edge aceita sessão comum (config.toml:24-25 verify_jwt=true; comentário em :148). job-worker/index.ts:138-140 reenvia o payload via supabase.functions.invoke com cliente service_role (:60). Nessa segunda chamada, isServiceRoleCaller (escalation.ts:12-21) devolve true e libera os destinatários ad-hoc em :626-628 e :754-756. |
| 777 | C-banco §1.1 | Replay recria a policy 'Authenticated full access' (FOR ALL, USING true) em até 13 tabelas | alta | continua aberto | supabase/migrations/20260828000003_comprehensive_rls_fix.sql:73-74 ainda roda DROP+CREATE POLICY "Authenticated full access %I" FOR ALL TO authenticated USING (true) WITH CHECK (true). A lista (:45-60) inclui webhook_events, system_logs, audit_log, job_queue, feature_flags etc. O grep 'Authenticated full access' em supabase/migrations só acha esse arquivo, sem DROP posterior. 20261203235000_job_queue_remove_policies_permissivas.sql:8-11 dropa outros nomes de policy, não este. A última migration é 20261228130000. |
| 778 | C-banco §1.2 | Correções de audit_log e job_queue não enxergam a policy ALL para authenticated | alta | continua aberto | A verificação em 20261126190000_audit_log_policies_restritas.sql:53-58 só olha cmd INSERT/SELECT e roles public/anon, então não pega policy FOR ALL TO authenticated. 20261203235000 derruba só 4 policies por nome. Nenhuma migration derruba 'Authenticated full access' (grep só acha 20260828000003:73-74, que a cria em audit_log e job_queue). Atenuante: 20261126190000:28 revoga UPDATE/DELETE/TRUNCATE de authenticated em audit_log, mas a policy ALL ainda libera SELECT/INSERT. Em job_queue não há REVOKE de escrita: 20261129170000:19 só dá GRANT SELECT. |
| 779 | C-banco §1.3 / §9 | has_role sem GRANT EXECUTE para authenticated no repo (produção tem); no replay todas as policies com has_role falham | alta | continua aberto | 20260715164406_77606d9a...sql:6 tem REVOKE EXECUTE ON FUNCTION has_role(uuid, app_role) FROM PUBLIC, anon, authenticated, e :14 só re-concede a service_role. O grep 'has_role' com grant em supabase/migrations só acha GRANT a authenticated em 20260712210653:41 e 20260712210839:3, as duas anteriores ao revoke. 20261203190000_user_roles_gestao_com_mfa.sql:8-10 registra que produção tem o EXECUTE, então o repo diverge da produção. |
| 786 | C-banco §3.1 | pause_cron_job/resume_cron_job SECURITY DEFINER sem search_path, sem checagem de papel e sem REVOKE (agenda SQL arbitrário) | critica | continua aberto | 20251226010001_configure_pg_cron.sql:154-182: pause_cron_job e resume_cron_job são SECURITY DEFINER sem SET search_path e sem checagem de papel, e resume chama cron.schedule(p_job_name, p_schedule, p_command). O grep não acha DROP nem REVOKE dessas funções em migration posterior. A 20261228090000 revoga só 7 outras funções, e não há 'ALL FUNCTIONS IN SCHEMA'. O arquivo segue no baseline do lint (scripts/ci/migrations-least-privilege-baseline.json:16). Produção: NÃO VERIFICADO. |
| 802 | D-2.1-E28 | Alerta de credencial Lalamove inválida (LALAMOVE_AUTH_FAILURE) só existe no lalamove-gateway, que os fluxos de pedido não usam (Etapa 28) | alta | continua aberto | O grep LALAMOVE_AUTH_FAILURE em supabase/functions e src só acha lalamove-gateway/index.ts:147. O front chama lalamove-api direto (useOrderSubmission.ts:81,193; useOrderActionsController.ts:64,108,135) e lalamove-uapi (useLalamoveUapi.ts:67). Em lalamove-api/index.ts:169-170 isRetryableStatus e em :191-196 errorLabelForStatus não tratam credencial, e o grep 10007\|AUTH_FAIL nas duas edges dá 0. Correção de detalhe: um 401 sem corpo documentado vira 'Lalamove recusou a requisicao (HTTP 401)' (:195), não 'indisponível'. O problema principal continua: sem classificação de credencial e sem alerta crítico. |
| 808 | D-2.2-A3 | Cenário A3: chave v3 revogada (502) tratada como indisponibilidade e re-tentada | alta | continua aberto | lalamove-api/index.ts:169-170: isRetryableStatus inclui 502. Em :261-275 o laço tenta de novo. errorLabelForStatus (:191-195) rotula >=500 como 'Lalamove indisponivel no momento'. O grep por AUTH_/credential/UNAUTHORI só acha :710 (credencial não configurada); não existe classificação de chave revogada nem alerta. |
| 840 | F-1 | Mapa ao vivo e motor geo sem fonte real de posição do motorista | alta | continua aberto | O único insert em driver_locations em supabase/functions é lalamove-webhook/index.ts:889, dentro de case 'DRIVER_LOCATION_UPDATED' (:849). job-worker/index.ts:1027 só lê. getDriver (lalamove-api/index.ts:437) é usado em :493, :606 e :1246, sem gravar posição. useDriverLocation (src/hooks/useLalamove.ts:136) não tem consumidor fora da definição. Não dá para verificar daqui se o evento de posição chega em produção. |
| 843 | F-4 | Cancelamento pelo painel não avisa o motorista nem gera alerta | alta | continua aberto | No caminho de sucesso, case 'cancel' (lalamove-api/index.ts:1048-1133) só faz UPDATE para status CANCELLED (:1091-1101). O alerta ORDER_CANCELLED (:1112-1124) só sai quando o UPDATE falha, e em nenhum caminho há notifyDriver nem histórico. _shared/orderStatus.ts:85 recusa como 'terminal' o webhook CANCELED posterior. Nenhum trigger dispara o M8: o trigger de 20261123200000:123-131 só fecha o tracking. |
| 844 | F-5 | ORDER_NOT_PERSISTED e erros da Lalamove não chegam ao operador (edge responde 500, data=null) | alta | continua aberto | lalamove-api/index.ts:906-913 responde code 'ORDER_NOT_PERSISTED' com status 500. Com status não-2xx o supabase.functions.invoke devolve data=null e o erro em FunctionsHttpError, então useOrderSubmission.ts:256 (response?.code) nunca dispara e o fluxo cai em :264 throw fnError.message genérico. A cotação (:108) também usa fnError.message, e parseEdgeError não aparece no arquivo. No cancelamento, useOrderActionsController.ts:111-115 ignora o warning/db_sync:false que a edge devolve (lalamove-api/index.ts:1128-1129) e mostra 'Pedido cancelado com sucesso'. |
| 853 | G-01 | 20260828000003 voltou a rodar do zero (#758) e cria 'Authenticated full access' FOR ALL USING(true) em 7 tabelas, nunca revertido | alta | continua aberto | 20260828000003_comprehensive_rls_fix.sql:73-74 ainda cria 'Authenticated full access %I' FOR ALL TO authenticated USING(true) WITH CHECK(true). Das tabelas da lista, 7 existem antes dessa migration (webhook_events, risk_rules, system_logs, audit_log, job_queue, auth_logs, feature_flags), e nenhuma delas é recriada depois. O grep 'Authenticated full access' só acha esse arquivo, sem nenhum DROP posterior. Mudou: o 'admin para todos' (:22-26) foi tratado por 20261128140000_harden_user_roles_rls.sql:33-79. Produção: NÃO VERIFICADO. |
| 854 | G-02 | Cadeia revoga EXECUTE de has_role/is_aal2 de authenticated; policies dependem; produção diverge | alta | continua aberto | 20260715164406:6 e :8 revogam has_role e is_aal2 de authenticated. O grep de GRANT is_aal2 só acha 20260516112942:9 e 20260711184057:11, anteriores, e o de has_role idem. As policies 'MFA admins can insert/update/delete roles' continuam em 20260712202439:17,22,28. 20261128140000:22-28 dropa outros nomes e o grep não acha DROP dessas. O comentário em _shared/auth.ts:45-46 ainda diz que has_role foi revogado, contra 20261203190000:8-10, que diz que produção tem o EXECUTE. |
| 856 | G-04 | Botões que mostram sucesso e não gravam: delete/update sem .select() negado pela RLS | alta | continua aberto | Nenhuma destas mutações usa .select() nem confere linhas afetadas, só 'if (error) throw': useDrivers.ts:225-247 (approve/block), useIncidents.ts:218-221 (delete), useWebhookEvents.ts:136-142, useAlertConfigurations.ts:129-135, useRiskRules.ts:85-91. Rotas inalteradas em App.tsx: :183 /drivers e :185 /incidents (operator), :189 /alert-configurations, :196 /risk-rules e :198 /webhooks (manager). Se a RLS de produção nega de fato: NÃO VERIFICADO. |
| 857 | G-05 | /job-queue (manager): lista vazia para manager e Reprocessar falha para todos (mark_job_failed revogado) | alta | continua aberto | src/App.tsx:176 tem /job-queue com requiredRole="manager". src/hooks/useJobQueue.ts:207 chama supabase.rpc('mark_job_failed'), revogado de authenticated em 20261122120200_job_queue_system.sql:173, e o grep não acha GRANT posterior. O comentário em :194-199 ainda diz que funciona. Em produção só existe 'Admins view jobs' (20261203235000:4-5), então manager vê a lista vazia. useAddJob (useJobQueue.ts:169) faz insert direto em job_queue (:179) e não tem consumidor em src. |
| 858 | G-06 | Viewer: rotas liberadas cujo dado/edge nega viewer (mapa, histórico, aprovar no dashboard) | alta | continua aberto | get-mapbox-token/index.ts:16 tem MAP_ROLES = ['admin','manager','operator'], sem viewer, mas App.tsx:157, :190, :191 e :194 liberam /, /notification-history, /live-map e /heatmap para viewer. Em 20261208090000_aprovacao_motorista_transacional.sql as funções de aprovar/rejeitar/classificar só checam auth.uid() IS NULL (:40, :87, :141), sem has_role, e :182-184 dão GRANT EXECUTE a authenticated. Nenhuma migration posterior as altera. useActiveAlerts.ts:70-73 segue dispensando alerta por update direto. |
| 887 | J-01 | Gate de cobertura mede só arquivos importados por teste: piso 51% esconde cobertura real de ~27,7% | alta | continua aberto | vitest.config.ts:12-30 tem thresholds 51/40/43/49 sem coverage.include nem coverage.all. O único include é o de testes, em :46. A versão é vitest ^5.0.3 (package.json:112). docs/agentes/mapa-repo.md:53 ainda diz 'cobertura mínima de 70% configurada'. docs/qa/05-PROGRESSO.md:479 e :526 continuam marcados [x]. |

---

## 2. Missão de órfãos em `src/`: medição

### 2.1 Como foi medido

- **Pontos de entrada:** `index.html:67` carrega `src/main.tsx`; `vite.config.ts:14` importa
  `src/lib/previewHosts.ts`. As rotas saem de `src/App.tsx` (lazy `import()`), e o menu de
  `src/components/layout/sidebar-config.ts`.
- **Grafo de imports por script próprio** ([`anexos/scan-orfaos.md`](anexos/scan-orfaos.md)). O script resolve o
  alias `@/` → `src/`, `import()`/lazy, `export * from` e referências por string. Re-export em barrel não conta
  como uso. Testes (`*.test.*`, `__tests__/`) ficam fora das entradas: arquivo usado só por teste conta como órfão.
- **Conferência com `npx -y knip@5 -c knip.json --include files`**: mesmo resultado, os 11 arquivos.
  Exports sem uso: `npx -y knip@5 -c knip.json --include exports --reporter json`.
- O grafo do graphify não foi usado porque `graphify-out/graph.json` não existe nesta máquina.

### 2.2 Números (re-scan na `main` 1cd7cbe; a 40f4d89 só acrescenta edges)

| Medida | Valor |
|---|---:|
| Arquivos em `src/` | 805 |
| Código (`.ts`/`.tsx`) | 798 |
| Testes | 225 |
| Código fora de teste | 573 |
| Alcançáveis a partir das entradas | 567 |
| **Arquivos órfãos** | **11** |
| Exports sem consumidor (knip) | 378 |

**Arquivos órfãos por categoria:** A (feature perdida) 0 · B (duplicata ou substituído) 6 · C (morto) 2 ·
D (intencional) 3.
**Por pasta:** `components/ui` 4 · `hooks` 3 · `lib` 2 · `types` 1 · `contracts` 1.

**Exports órfãos por categoria:** A 5 · B 45 · C 44 · D 284.
**Por pasta:** `components` 150 · `hooks` 121 · `lib` 71 · `types` 21 · `pages` 6 · `i18n` 3 · `utils` 3 ·
`routes` 2 · `integrations` 1.

Os 378 exports foram classificados em duas frentes:

- **235 tipos, constantes e funções:** classificados um a um pelo workflow `wf_fd8eb958-77a`, com 8 agentes
  (classificação seguida de verificação adversarial). Resultado: A 2 · B 24 · C 33 · D 176.
- **143 componentes e hooks:** triagem manual e com 2 agentes Explore. Resultado: A 3 · B 21 · C 11 · D 108.

### 2.3 Os 11 arquivos órfãos

| Arquivo | Cat. | Evidência | Destino |
|---|---|---|---|
| `src/components/ui/chart.tsx` | D | Primitivo shadcn mantido por decisão registrada (`docs/planos/PLANO_FRONTEND_190_ETAPAS.md:966`, `docs/qa/04-PLANO.md:4746`) | relatório |
| `src/components/ui/dataRefreshIndicator/LiveIndicator.tsx` | B | A versão viva é o `Badge variant="live"` (`badge.tsx:41`), usado em `MetricCard.tsx:127-129` | relatório |
| `src/components/ui/dataRefreshIndicator/SyncStatusBadge.tsx` | C | Extraído na #864; `git log -S"<SyncStatusBadge"` = 0 usos; só teste | relatório |
| `src/components/ui/fab-variants.tsx` | C | Só re-exportado em `floating-action-button.tsx:8`; 0 usos na história | relatório |
| `src/contracts/schemas.generated.ts` | D | Gerado por `scripts/ci/gerar-esquemas-contrato.mjs`; só teste | relatório |
| `src/hooks/useDataRefresh.ts` | B | As telas fazem o mesmo à mão (`MetricsPage.tsx:57-58`) | relatório |
| `src/hooks/useGeo.ts` | B | Fachada; as versões vivas são `useMapbox`/`useGeoSearch` | relatório |
| `src/hooks/useSystemHealth.ts` | B | Substituído por `useSystemHealthExpanded` (`SystemHealthPage.tsx:5,33`; #802) | relatório |
| `src/lib/lalamoveGuards.ts` | B | Duplicado por `isTerminalStatus` (`lalamoveOrderEdit.ts:58`) | relatório |
| `src/lib/wcag.ts` | D | Utilitário de teste (cabeçalho, linha 3) | relatório |
| `src/types/geo.ts` | B | Terceira cópia do contrato do geo-gateway; versões vivas em `useGeoSearch.ts:10,18` e `mapbox/types.ts:52-98` | relatório |

As evidências completas estão em [`orfaos-arquivos.csv`](orfaos-arquivos.csv). Pela regra da missão, os itens
B, C e D não foram apagados, refatorados nem renomeados.

### 2.4 Rotas sem link nem menu

| Rota | Cat. | Evidência |
|---|---|---|
| `/cache-status` | D | `App.tsx:172` só faz `Navigate` para `/cache-monitoring` (rota legada) |
| `/reset-password` | D | Aberta pelo link do e-mail (`ForgotPasswordPage.tsx:37`, `usePasswordResetActions.ts:48`) |
| `/auth`, `/forgot-password`, `/mfa-enroll`, `/mfa-verify`, `/unauthorized` | D | Fluxo de autenticação: `ProtectedRoute.tsx` e `AuthPage.tsx` redirecionam para elas |
| `/system-health-expanded` | D | Redirect legado (`App.tsx:171` → `/system-health`, #802) |

Nenhuma rota de tela ficou sem entrada no menu.

---

## 3. Funcionalidades perdidas (A): o que foi religado

As 4 funcionalidades A vieram do scan de exports: o arquivo era usado, mas a função ou tela exportada não tinha
consumidor. Cada uma virou uma branch e uma PR a partir da `main` atualizada.

| # | Funcionalidade | Peças órfãs | Onde foi ligada (arquivo:linha na branch da PR) | PR | Destino |
|---|---|---|---|---|---|
| 1 | Preferências de notificação (horário silencioso, tipos de alerta, som) | `NotificationPreferences.tsx`, `SoundSettingsPanel.tsx` | `AlertsHeader.tsx:5` (import) e `:70`: o botão "Configurar", antes sem handler, abre a tela. Os alertas já respeitam essas escolhas (`useRealtimeSubscriptions.ts:18`) | [#1027](https://github.com/adm01-debug/Lalamove_V2/pull/1027) | EM PR ABERTA (CI na fila; deploy depende da Vercel) |
| 2 | Incidentes no perfil do motorista | `useDriverIncidents` | `DriverProfileModal.tsx:16,110,130`: nova aba "Incidentes"; `DriverProfileTabs.tsx:221-222`: `IncidentsTab` com carregando, erro com "tentar de novo" e lista vazia | [#1028](https://github.com/adm01-debug/Lalamove_V2/pull/1028) | EM PR ABERTA (bloqueada pelo teto de bundle, ver 4.3) |
| 3 | Editar incidente (tipo, severidade, descrição) | `useUpdateIncident` | `IncidentsPage.tsx:12,23,50,311,321`: botão "Editar" nas listas desktop e mobile e `EditIncidentDialog`. Pelas migrations, a RLS de UPDATE em `driver_incidents` é só admin ou gerente (`20260108144121…sql:177-179`) | [#1029](https://github.com/adm01-debug/Lalamove_V2/pull/1029) | EM PR ABERTA (bloqueada pelo teto de bundle, ver 4.3) |
| 4 | Dimensões máximas da carga na escolha do veículo | `getServiceDimensions` (só usado em teste, `lalamoveCanonical.test.ts:46`) | `newOrder/constantes.ts:2,23-24,33`; exibido em `RouteVehicleSection.tsx:57` ("até X kg · C × L × A m") | [#1031](https://github.com/adm01-debug/Lalamove_V2/pull/1031) | EM PR ABERTA (CI na fila; deploy depende da Vercel) |

**Verificado localmente antes de cada PR, em comandos rodados nesta sessão:**

| PR | Testes | Tipos (`npx tsc --noEmit -p tsconfig.app.json`) | Lint (`npx eslint` nos arquivos tocados) | Mensagem de commit |
|---|---|---|---|---|
| #1027 | `alertsSections.test.tsx` 10/10 | 0 erros | 0 | `commit-msg-lint` OK |
| #1028 | `IncidentsTab.test.tsx` 3/3 (lista, vazio, erro) | 0 | 0 | OK |
| #1029 | `editIncident.test.tsx` 3/3 | 0 (depois de corrigir) | 0 | OK |
| #1031 | `src/components/orders/newOrder` 27/27 | 0 | 0 | OK |

Nenhum item A foi marcado **LIGADO**. Pela definição da missão, LIGADO exige PR mergeada, deploy confirmado e a
tela funcionando com request ou log real. Nenhuma das 4 PRs chegou a isso: o CI está na fila e a Vercel bloqueia
todo deploy.

**Re-scan final:** os 4 exports continuam sem consumidor na `main` (`40f4d89`) porque as PRs ainda não foram
mergeadas. O re-scan que prova a ligação só pode rodar depois dos merges (**pendente**).

---

## 4. PRs desta sessão

| PR | O que muda | Estado em 14/12 02:55 UTC |
|---|---|---|
| [#1020](https://github.com/adm01-debug/Lalamove_V2/pull/1020) `security(job-worker)` | `job-worker` exige `requireCronCaller` (`DISPATCHER_KEY` ou `service_role`); antes, qualquer usuário logado disparava jobs com `service_role` | **Mergeada** (squash `161b248`, 02:30 UTC), com os 7 checks obrigatórios verdes. Branch apagada. Deploy da edge: run `49198946878` **na fila** |
| [#1021](https://github.com/adm01-debug/Lalamove_V2/pull/1021) `fix(lalamove-uapi)` | A importação UAPI grava `CANCELLED`, que o enum `order_status` aceita, no lugar de `CANCELED`, que fazia o insert falhar; com teste | **Mergeada** (squash `40f4d89`, 02:44 UTC), com os 7 checks obrigatórios verdes. Branch apagada. Deploy da edge: run `49200478343` **na fila** |
| [#1027](https://github.com/adm01-debug/Lalamove_V2/pull/1027) `feat(alertas)` | Item A 1 | Rascunho; lint/tipos, contratos Deno e guarda AGENTS verdes; `test`, `E2E` e `security` na fila |
| [#1028](https://github.com/adm01-debug/Lalamove_V2/pull/1028) `feat(motoristas)` | Item A 2 (+ `inventario/estado/rotas.json` regerado em `d6b9e97`) | Rascunho; reprovou no teto de bundle (`total-assets` 2030,2 > 2030 KB). Refeito na fila |
| [#1029](https://github.com/adm01-debug/Lalamove_V2/pull/1029) `feat(incidentes)` | Item A 3 (+ CSS em `ae4ca79` e `rotas.json` em `334bdce`) | Rascunho; reprovou no teto de bundle (2030,1 > 2030 KB). Refeito na fila |
| [#1031](https://github.com/adm01-debug/Lalamove_V2/pull/1031) `feat(pedidos)` | Item A 4 | Rascunho; contratos Deno verdes; restante na fila |

### 4.1 Falhas de CI recebidas e o que foi feito

Cada evento está no [registro de eventos](eventos-github.md).

| Evento | PR | Causa (evidência) | O que foi feito |
|---|---|---|---|
| `Guardas de qualidade` falhou | #1029 | `bundle-budget`: `initial-css` 20,606 > 20,6 KB e `total-assets` 2030,1 > 2030 KB (job `151330820706`). A única regra de CSS nova era `hover:text-primary` | Troca por `hover:text-foreground`, que já existe em 20 telas: o CSS volta a 20,598 KB (commit `ae4ca79`). O total segue 0,1 KB acima do teto (ver 4.3); comentário na PR |
| `Guardas de qualidade` falhou | #1028 | `total-assets` 2030,2 > 2030 KB (job `151329883857`); tipos, a11y, i18n e CSS OK | Comentário na PR (ver 4.3) |
| `Guardas de perimetro` falhou | #1028 | `gerar-rotas --check`: `inventario/estado/rotas.json` não registrava o `useDriverIncidents` (job `151329884297`) | Regerado com `node scripts/inventario/gerar-rotas.mjs` (commit `d6b9e97`). A mesma falha foi encontrada e corrigida na #1029 antes do CI (commit `334bdce`). As outras guardas do job rodaram localmente nas 4 branches e passaram |
| Vercel `lalamove-v2-pro`: Deployment was blocked | todas | Bloqueio do projeto (ver 1.4, item 1) | Um comentário por PR com a evidência |
| Vercel `lalamove-v2`: Creating the Deployment Timed Out | #1020, #1021, #1027, #1028, #1029 | Projeto antigo; o deploy não chega a ser criado; aparece até na #1020, que só mexe em edge | Um comentário por PR. Esse check não está entre os 7 obrigatórios |
| Qodo "trial has ended" / Codex "review failed" | #1020 | Bots de revisão sem crédito ou com falha própria, sem apontamento | Nada a fazer |

### 4.2 Medição do bundle (build local, `npx vite build` + `node scripts/ci/bundle-budget.mjs`)

| Build | Total de assets (gzip) | CSS inicial |
|---|---:|---:|
| `main` 1cd7cbe | 2029,7 KB | 20,598 KB |
| #1027 | 2023,5 KB | 20,6 KB |
| #1028 | 2030,3 KB | 20,6 KB |
| #1029, depois do `ae4ca79` | 2030,1 KB | 20,598 KB |
| #1031 | 2029,8 KB | 20,6 KB |
| Teto (`performance-budget.json`) | 2030 KB | 20,6 KB |

### 4.3 Bloqueio do teto de bundle e conflito com a PR #1013

A `main` está só 0,3 KB abaixo do teto de `total-assets`, então qualquer tela nova estoura. A
[#1013](https://github.com/adm01-debug/Lalamove_V2/pull/1013), de outro agente, já altera `performance-budget.json`
(`total-assets` 2036 KB, `initial-css` 21,7 KB). Pela regra do `AGENTS.md` ("PR aberta nos mesmos arquivos → pare
e avise o dono"), esta sessão **não** mexeu no teto. A #1028 e a #1029 passam quando a #1013 for mergeada ou
quando você liberar outro teto.

**Falha desta sessão:** a #1013 também altera `inventario/estado/rotas.json`, e os commits `d6b9e97` (#1028) e
`334bdce` (#1029) mexeram nesse arquivo sem checar antes se alguma PR aberta tocava nele. É um arquivo gerado:
quem mergear por último precisa rodar `node scripts/inventario/gerar-rotas.mjs` de novo. Mesmo assim, é sobreposição
com PR de outro agente e fica registrada aqui.

---

## 5. Linha do tempo (UTC, 14/12)

| Hora | Fato |
|---|---|
| 13/12 16:48 | Último deploy de produção `READY` na Vercel (`84cb1cc`) |
| 00:05 | Projeto `lalamove-v2-pro` alterado na Vercel; daí em diante, todo deploy sai `BLOCKED` |
| 00:23–01:22 | Scan de arquivos (11 órfãos) e de exports (378) |
| 01:00–01:02 | PRs #1020 e #1021 abertas |
| 01:29–01:44 | PRs #1027, #1028, #1029 e #1031 abertas |
| 01:37–01:43 | Workflow `wf_fd8eb958-77a` classifica os 235 exports; sai o 4º item A (#1031) |
| 02:11 | #1029 reprova no teto de bundle; correção de CSS `ae4ca79` |
| 02:19 | #1028 reprova no inventário de rotas; correção `d6b9e97` (e `334bdce` na #1029) |
| 02:30 | #1020 mergeada (`161b248`) |
| 02:44 | #1021 mergeada (`40f4d89`); deploy de produção da `main` sai `BLOCKED` na Vercel |
| 02:55 | 25 runs na fila do Actions, 0 rodando; deploys das edges sem iniciar |

---

## 6. NÃO VERIFICADO

- **Banco de produção:** RLS, tabelas e colunas foram conferidas só nas migrations. Nenhum MCP desta sessão
  aponta para `iecgydonctmabiijadsf`.
- **`DISPATCHER_KEY` em produção:** necessária para o agendador continuar disparando o `job-worker` depois do
  deploy da #1020.
- **Qual configuração da Vercel bloqueia os deploys:** só o horário (00:05:41 UTC) é conhecido; a API não mostra
  o campo alterado.
- **Causa da fila do Actions:** limite de minutos ou de concorrência; a cobrança não aparece pela API.
- **Deploy das edges `job-worker` e `lalamove-uapi`** com as correções da #1020 e da #1021: os runs ainda estão na
  fila.
- **Tela funcionando em produção** para os 4 itens A: nenhum foi mergeado nem publicado.
- **Os 37 itens "não verificável"** do [`itens.csv`](itens.csv) dependem do banco ou de painel de produção.

---

## 7. Próximos passos

1. **Desbloquear o projeto `lalamove-v2-pro` na Vercel**: nada mergeado desde 13/12 16:48 UTC está no ar. A
   alteração foi feita às 00:05 UTC no painel do time `promo-brindes-2027`.
2. **Destravar o GitHub Actions** (minutos ou concorrência da conta): o deploy das correções de segurança
   (#1020) e de importação (#1021) está parado na fila, assim como o CI das 4 PRs de funcionalidade.
3. **Mergear a #1013 ou liberar um teto de bundle maior**: sem isso, "incidentes no perfil do motorista" (#1028)
   e "editar incidente" (#1029) não entram.
