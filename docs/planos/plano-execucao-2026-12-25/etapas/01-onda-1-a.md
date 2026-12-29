# Onda 1: a tela para de prometer ou afirmar o que não acontece, e nada vence sem aviso

Leia antes as regras globais (seção 4) em [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md).

### E006 — Adiar o fim da versão antiga da API interna antes de 31/12

- **Rastreio:** 270 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 1 · depois de E001 · paralelizável com E007, E008, E009, E010
- **Objetivo de negócio:** nenhum prazo falso vence enquanto o próprio sistema ainda usa a versão antiga.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D01 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **270:** A data 31/12 não derruba nada sozinha: ela só aparece no aviso das respostas, nenhum código recusa a v1. O tráfego v1 é todo interno (tela e crons). Falta adiar a data ou migrar, e a migração tem um pré-requisito não documentado: o cabeçalho da… [supabase/functions/_shared/contract.ts:20 e :47, com sunsetDate usado só em :100-108 e :263-265…]
- **Escopo — fazer:**
  1. Mudar `sunsetDate` em `supabase/functions/_shared/contract.ts` para a data aprovada.
  2. Regerar `docs/integracoes/openapi-edges.yaml` com `scripts/contratos/gerar-openapi.ts`.
  3. Atualizar a data em `docs/API_CONTRACTS.md`.
- **Escopo — NÃO fazer:** não mudar `DEFAULT_VERSION`; não alterar os clientes (etapas E112 a E114).
- **Arquivos/objetos esperados:** `supabase/functions/_shared/contract.ts`; `docs/API_CONTRACTS.md`; `docs/integracoes/openapi-edges.yaml`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] `deno test --allow-net --allow-env --allow-read supabase/functions/_shared/contract.test.ts` → verde
  - [ ] Resposta de uma edge em produção traz o cabeçalho de fim de versão com a data nova
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Run de "Deploy Edge Functions" verde (id registrado)
  - [ ] Em produção: primeiro comportamento acima repetido, com log ou consulta anexados
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o deploy das funções publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E007 — Corrigir os avisos falsos nas telas de chave do mapa e de bloqueio por IP

- **Rastreio:** 113, 302, 276 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 1 · sem dependência direta · paralelizável com E006, E009, E010, E011
- **Objetivo de negócio:** o administrador não perde uma chave nem barra um operador por acreditar no aviso da tela.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):**
  - **113:** A rotação continua devolvendo o token secreto para o navegador do admin e não grava nada no servidor. Pior: a tela afirma que o token foi 'gravado como secret' e descarta o valor, então quem usar o botão cunha uma chave que ninguém guarda. [supabase/functions/geo-admin/index.ts:197 (new_token no corpo) e :205-212 (next_steps manda rodar supabase…]
  - **302:** O botão existe, mas não completa a rotação: além dos dois secrets ausentes, o token novo volta para a tela e é descartado, com mensagem de sucesso falsa. Rodar hoje, com os secrets, criaria uma chave solta na conta. [src/pages/MapsSettingsPage.tsx:434 ('Token rotacionado e gravado como secret') contra…]
  - **276:** O bloqueio passou a existir, mas só em duas edges (lalamove-api e evaluate-driver); as outras 33 não consultam a lista. As duas telas ainda avisam que a lista 'não é aplicada', o que deixou de ser verdade: cadastrar um IP hoje já pode barrar quem… [supabase/functions/_shared/networkGuard.ts; uso em lalamove-api/index.ts:1484 e evaluate-driver/index.ts…]
- **Escopo — fazer:**
  1. Trocar os dois textos "gravado como secret" de `src/pages/MapsSettingsPage.tsx` pela descrição real do que a edge faz.
  2. Desabilitar "Cunhar novo token" enquanto o destino da chave não existir, com a explicação ao lado.
  3. Ajustar em `src/hooks/useGeoAdmin.ts` o tipo da resposta ao que a edge devolve.
  4. Trocar o aviso "não é aplicada" das duas telas pelo alcance real: criação e avaliação de entregas.
  5. Atualizar o teste que hoje trava o texto antigo.
- **Escopo — NÃO fazer:** não gravar chave no servidor nem mudar a edge (etapa E081); não ampliar onde a lista vale (etapa E109).
- **Arquivos/objetos esperados:** `src/pages/MapsSettingsPage.tsx`; `src/hooks/useGeoAdmin.ts`; `src/hooks/__tests__/useGeoAdmin.rotate.test.ts`; `src/pages/GeoBlockingPage.tsx`; `src/pages/IPWhitelistPage.tsx`; `src/pages/geo-ip-aviso.test.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] `grep -n "gravado como secret" src/pages/MapsSettingsPage.tsx` → 0
  - [ ] `npx vitest run src/hooks/__tests__/useGeoAdmin.rotate.test.ts` → verde
  - [ ] `npx vitest run src/pages/geo-ip-aviso.test.ts` → verde com o texto novo
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: o botão aparece desabilitado com o motivo (captura ou log)
  - [ ] Em produção: as duas telas mostram o alcance real (captura ou log)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E008 — Confirmar "salvo" só quando o banco gravou

- **Rastreio:** OBS-G-04 (anexo G §3 e §4 (efeito da correção do item 855); resíduo dos itens 855 e 856) · OBS-G-05 (anexo G §4; resíduo do item 856)
- **Onda / ordem:** Onda 1 · sem dependência direta · paralelizável com E006, E009, E010, E012
- **Objetivo de negócio:** a tela só confirma o que ficou gravado de verdade.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):**
  - **OBS-G-04:** Desde 20270109090000 gravar em alert_configurations exige segundo fator, mas /alert-configurations e /settings não o pedem. Quem entra sem ele vê 'Configurações salvas com sucesso!' em /settings sem nada gravado, e em /alert-configurations recebe… [supabase/migrations/20270109090000_mfa_exigido_nas_tabelas_de_seguranca.sql (item 4; versão no ledger)…]
  - **OBS-G-05:** Motoristas, incidentes, regras e exclusões já conferem as linhas afetadas. Faltam: confiar/remover/renomear dispositivo, renomear passkey, editar IP permitido, padrões de mapa, reprocessar webhook e restaurar motorista. Ao desfazer uma aprovação, a… [src/hooks/useUserDevices.ts:44-51,63-71,83-90; src/hooks/useWebAuthn.ts:293-299…]
- **Escopo — fazer:**
  1. Em `useAlertSettings.ts` e `useAlertConfigurations.ts`, gravar com `select('id')` e tratar zero linha como falta de permissão, com mensagem própria.
  2. Cobrir com teste os dois hooks: 1 linha → sucesso; 0 linha → erro.
  3. Aplicar o padrão já usado em services/drivers.ts (select('id') seguido de exigirLinhasGravadas) nesses pontos, movendo o helper para src/lib.
  4. Nas duas funções de desfazer, checar error e linhas.
- **Escopo — NÃO fazer:** não mudar a exigência de segundo fator da rota (etapa E101); não mexer em telas que já conferem (motoristas, incidentes, regras).
- **Arquivos/objetos esperados:** `src/hooks/useAlertSettings.ts`; `src/hooks/useAlertConfigurations.ts`; `src/hooks/useUserDevices.ts`; `src/hooks/useWebAuthn.ts`; `src/services/ipWhitelist.ts`; `src/hooks/useGeoAdmin.ts`; `src/hooks/useWebhookEvents.ts`; `src/services/drivers.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] `npx vitest run src/hooks` → verde com os dois casos novos
  - [ ] `npx vitest run` dos arquivos tocados → verde com caso de 0 linha em cada um
  - [ ] `grep -n "exigirLinhasGravadas" src/hooks/useUserDevices.ts src/hooks/useWebAuthn.ts src/services/ipWhitelist.ts` → 1 ou mais por arquivo
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: salvar sem segundo fator mostra o motivo, não sucesso (captura ou log)
  - [ ] Em produção: renomear um aparelho de teste confirma e persiste após recarregar (captura ou log)
  - [ ] Inventário atualizado: OBS-G-05 → resolvido (E008)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E009 — Esconder o assistente de IA que sempre dá erro

- **Rastreio:** 298 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 1 · sem dependência direta · paralelizável com E007, E008, E010, E011
- **Objetivo de negócio:** o operador não clica num botão que nunca responde.
- **Tipo:** banco (dado) · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** D18 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **298:** O assistente de rotas aparece e sempre dá erro por falta da chave de IA. Desde 18/12 há um segundo lugar com o mesmo problema: a análise de IA dentro do detalhe do pedido. A flag que esconderia os dois está ligada e não tem tela para desligar. [supabase/functions/route-analyzer/index.ts:36-41 e :191-196 (gateway da Lovable)…]
- **Escopo — fazer:**
  1. Migration idempotente que grava `is_enabled=false` na flag `ai_route_optimization`; ela esconde o assistente do painel e a análise no detalhe do pedido.
- **Escopo — NÃO fazer:** não apagar o código nem cadastrar chave (etapa E172).
- **Arquivos/objetos esperados:** `supabase/migrations/` (arquivo novo); `src/components/dashboard/AIRouteChatbot.tsx`; `src/components/orders/orderDetail/OrderAiAnalysisBox.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] PR aberta com o SQL e o caminho de volta, sem mergear
  - [ ] Estado anterior registrado (consulta; cópia em local privado se houver dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] `SELECT is_enabled FROM feature_flags WHERE name='ai_route_optimization'` → false
  - [ ] Versão aplicada aparece em `supabase/migrations-ledger.txt`
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: o painel e o detalhe do pedido não mostram mais o assistente (captura ou log)
- **Evidência a anexar no fechamento:** link da PR, aprovação, local da cópia e consultas de antes e depois.
- **Rollback:** restaurar a partir da cópia registrada e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E010 — Fazer "Solicitar acesso" chegar a alguém

- **Rastreio:** 46 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 1 · sem dependência direta · paralelizável com E008, E009, E011, E012
- **Objetivo de negócio:** pedido de acesso deixa de cair num endereço que não existe.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D03 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **46:** O botão 'Solicitar acesso' da tela de acesso negado abre um e-mail para um endereço que não existe; o pedido de acesso se perde. [src/pages/UnauthorizedPage.tsx:81 (mailto:admin@lalamove.local fixo).]
- **Escopo — fazer:**
  1. Com o destino informado pelo dono, criar a variável VITE_ACCESS_REQUEST_EMAIL (não é segredo) e montar o mailto a partir dela, com encodeURIComponent em assunto e corpo.
  2. Sem a variável, esconder o botão em vez de abrir endereço inválido.
  3. Teste cobrindo os dois casos.
- **Escopo — NÃO fazer:** não criar tela nova de pedidos de acesso.
- **Arquivos/objetos esperados:** `src/pages/UnauthorizedPage.tsx`; `src/vite-env.d.ts`; `.env.example`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] grep -rn 'lalamove.local' src devolve 0
  - [ ] o teste da página mostra o href com o e-mail configurado e o botão ausente sem configuração
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: o botão abre o e-mail configurado, ou não aparece (captura ou log)
  - [ ] Inventário atualizado: 46 → resolvido (E010)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E011 — Tirar o botão "Reprocessar" que não reprocessa

- **Rastreio:** OBS-G-06 (anexo G §4 (linha /webhooks), achado vizinho visto na conferência; sem item no…)
- **Onda / ordem:** Onda 1 · sem dependência direta · paralelizável com E009, E010, E012, E013
- **Objetivo de negócio:** ninguém conta com um reprocessamento que não acontece.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D36 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **OBS-G-06:** A ação grava processed=false e avisa 'marcado para reprocessamento', mas nenhum job ou edge lê eventos pendentes. O evento só seria tratado se a Lalamove o reenviasse. [src/hooks/useWebhookEvents.ts:112-124; src/pages/WebhooksPage.tsx:69,73-80…]
- **Escopo — fazer:**
  1. Com D36 = retirar: remover a ação da tela de Webhooks e do hook, mantendo "marcar como processado".
  2. Se a resposta for "deve funcionar", parar e registrar: vira trabalho próprio com fila e idempotência.
- **Escopo — NÃO fazer:** não criar job de reprocessamento.
- **Arquivos/objetos esperados:** `src/pages/WebhooksPage.tsx`; `src/hooks/useWebhookEvents.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] `grep -rn "reprocessamento" src/pages/WebhooksPage.tsx src/hooks/useWebhookEvents.ts` → 0
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: a tela de Webhooks não mostra mais "Reprocessar" (captura ou log)
  - [ ] Inventário atualizado: OBS-G-06 → resolvido (E011)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E012 — Mostrar em menus, atalhos e painel só o que o papel pode usar

- **Rastreio:** 725, 726, 858 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 1 · sem dependência direta · paralelizável com E010, E011, E013, E014
- **Objetivo de negócio:** quem só consulta não é levado a telas de "sem permissão" nem vê botão que dá erro.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):**
  - **725:** Menu lateral, "Mais" e busca já escondem Configurações de quem não é gerente. O menu da conta na barra lateral e o botão flutuante ainda oferecem a tela e levam a "sem permissão". [src/components/layout/Sidebar.tsx:235-238 (sem papel); src/components/layout/AppLayout.tsx:111 e :126-152…]
  - **726:** O botão flutuante monta a lista sem olhar o papel, e só a tecla S foi protegida nos atalhos. Viewer ainda é levado a Pedidos, Motoristas, Aprovações, Alertas e Incidentes, que ele não pode abrir. A busca também anuncia atalhos trocados. [src/components/layout/AppLayout.tsx:104-157 (getContextualActions sem meetsRole)…]
  - **858:** O banco já exige gerente para aprovar motorista e o mapa abre para viewer. Falta a tela: o painel inicial mostra os botões Aprovar e Recusar, e dispensar alerta, a quem só pode ver, e o clique dá erro. [src/pages/DashboardRedesigned.tsx:424-428 (sem papel); src/components/dashboard/ApprovalQueue.tsx:134-142…]
- **Escopo — fazer:**
  1. Mostrar "Configurações" no menu da conta só com meetsRole(papel, "manager").
  2. O botão flutuante sai com o filtro do item 726.
  3. Derivar o papel de cada destino de rotaPorPath no route-config e filtrar as ações flutuantes e destinoDoAtalho por ele.
  4. Na busca, ler o atalho de NAVEGACAO_POR_LETRA em vez de texto fixo.
  5. Passar onApprove/onReject só com isManagerOrAbove() e onDismiss só para operador ou acima; sem o callback, o componente não desenha o botão.
  6. Aplicar o mesmo ao sino.
- **Escopo — NÃO fazer:** não mudar a permissão das rotas; não mudar a regra do banco, que já exige gerente.
- **Arquivos/objetos esperados:** `src/components/layout/Sidebar.tsx`; `src/components/layout/AppLayout.tsx`; `src/lib/shortcuts.ts`; `src/hooks/useCommandPaletteSearch.ts`; `src/pages/DashboardRedesigned.tsx`; `src/components/dashboard/ApprovalQueue.tsx`; `src/components/layout/HeaderNotifications.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Teste por papel: viewer não recebe ação flutuante nem atalho para Pedidos, Motoristas, Aprovações, Alertas e Incidentes
  - [ ] Teste: menu da conta não mostra Configurações para viewer e operador
  - [ ] `npx vitest run src/lib/shortcuts.test.ts src/components/layout` → verde
  - [ ] Teste: painel com papel viewer não desenha os botões; com gerente, desenha
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: com conta de leitura, nenhum item do menu ou atalho leva a `/unauthorized` (captura ou log)
  - [ ] Em produção: com conta de leitura o painel não mostra os botões (captura ou log)
  - [ ] Inventário atualizado: 725, 726, 858 → resolvido (E012)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E013 — Deixar alcançar o motorista além do 50º na frota da Lalamove

- **Rastreio:** 571 (`itens.csv` de 14/12) · OBS-R-06 (anexo R, linha QA-267, ressalva (1); resíduo do item 571)
- **Onda / ordem:** Onda 1 · sem dependência direta · paralelizável com E011, E012, E014, E015
- **Objetivo de negócio:** a frota inteira fica visível, ou a tela diz com clareza que não está.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):**
  - **571:** Cupons paginam. A frota ainda traz só a primeira página e avisa quando a lista enche; acima disso só pela busca. [src/hooks/useLalamoveUapi.ts:448 (page_no: 1); src/components/lalamove/UapiFleetPanel.tsx sem controle de…]
  - **OBS-R-06:** O painel pede sempre a página 1 com 50 motoristas e orienta a usar a busca. Quando a resposta vem da cópia gravada pelo coletor, a busca filtra só esses 50, então o aviso manda fazer algo que não encontra o restante. [src/hooks/useLalamoveUapi.ts:438,448 (page_no 1, 50) e :459-461 (filtro local na cópia)…]
- **Escopo — fazer:**
  1. Receber a página como parâmetro no hook da frota e pôr Anterior e Próxima iguais aos do painel de cupons; voltar à página 1 quando a busca mudar.
  2. Quando a resposta vier da cópia gravada, trocar o aviso para dizer que só os 50 primeiros foram copiados.
- **Escopo — NÃO fazer:** não mudar o coletor.
- **Arquivos/objetos esperados:** `src/hooks/useLalamoveUapi.ts`; `src/components/lalamove/UapiFleetPanel.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Teste do painel: fonte ao vivo com 51 motoristas mostra "Próxima"; fonte cópia mostra o aviso novo
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: a frota abre com paginação ou com o aviso correto (captura ou log)
  - [ ] Inventário atualizado: 571, OBS-R-06 → resolvido (E013)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E014 — Corrigir as mensagens do detalhe do pedido: motivo da recusa e promessa de preço

- **Rastreio:** 502 (`itens.csv` de 14/12) · OBS-F-04 (F_fluxos.md, Fluxo 1, elos 5 e 15 (mensagem genérica))
- **Onda / ordem:** Onda 1 · sem dependência direta · paralelizável com E011, E012, E013, E016
- **Objetivo de negócio:** o operador lê o motivo real e não recebe garantia que ninguém confirmou.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D39 (seção 3) — não bloqueia: esta etapa pode ser feita antes da resposta
- **Contexto mínimo (da auditoria):**
  - **502:** A confirmação da troca mostra pedido, motorista que sai, motivo e consequência. Falta só confirmar com a Lalamove se a troca gera cobrança; a tela hoje afirma 'mesmo valor'. [src/components/orders/orderDetail/ChangeDriverBox.tsx:76-103 (texto 'com o mesmo endereço e o mesmo valor').]
  - **OBS-F-04:** O item 844 corrigiu cotação, criação e cancelamento. Nas outras ações, se a Lalamove recusa ou falta papel, o operador vê só 'Edge Function returned a non-2xx status code', sem o motivo que a edge devolveu. [src/components/orders/orderDetail/useOrderActionsController.ts:74-78 (change-driver)…]
- **Escopo — fazer:**
  1. Retirar a afirmação "o mesmo valor" do diálogo.
  2. Se a resposta da Lalamove já existir (D39), escrever a regra real e registrá-la em `docs/LALAMOVE_API_V3.md` com a data.
  3. Nas chamadas listadas, trocar 'throw error' por 'throw new Error(await mensagemDeErro(error, texto padrão))', como já faz o cancelamento em useOrderActionsController.ts:123.
  4. Cobrir change-driver e priority-fee com teste de FunctionsHttpError 403 e 422.
- **Escopo — NÃO fazer:** não mudar a chamada de troca; não mudar os códigos de erro das edges.
- **Arquivos/objetos esperados:** `src/components/orders/orderDetail/ChangeDriverBox.tsx`; `src/components/orders/orderDetail/__tests__/consequenciaDestrutiva.test.tsx`; `src/components/orders/orderDetail/useOrderActionsController.ts`; `src/components/orders/ImportCSVDialog.tsx`; `src/components/orders/OrderGeoEvents.tsx`; `src/components/dashboard/AIRouteChatbot.tsx`; `src/lib/edge-error.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] `npx vitest run src/components/orders/orderDetail/__tests__/consequenciaDestrutiva.test.tsx` → verde com a frase nova
  - [ ] Teste de `change-driver` e `priority-fee` com `FunctionsHttpError` 403 e 422 mostra a mensagem da edge
  - [ ] `npx vitest run src/components/orders` → verde
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: o diálogo não promete mais o mesmo valor (captura ou log)
  - [ ] Em produção: uma recusa de teste mostra o motivo em português (captura ou log)
  - [ ] Inventário atualizado: 502, OBS-F-04 → resolvido (E014)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).
