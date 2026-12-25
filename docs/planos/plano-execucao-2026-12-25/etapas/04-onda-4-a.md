# Onda 4: o que foi construído e não ligado passa a funcionar ou sai, e as telas ficam mais simples

Leia antes as regras globais (seção 4) em [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md).

### E063 — Remover componentes de tela que nenhuma tela usa

- **Rastreio:** OBS-A-01 (A_frontend.md §5.1 e §5.4; scan-orfaos.md; orfaos-arquivos.csv…) · OBS-E-06 (docs/auditorias/orfaos-2026-12-17/README.md seções 2 e 3; orfaos-arquivos.csv)
- **Onda / ordem:** Onda 4 · depois de E023 · paralelizável com E065, E066, E067, E068
- **Objetivo de negócio:** quem mantém o sistema não perde tempo com tela morta.
- **Tipo:** código-front · **Risco:** R0 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):**
  - **OBS-A-01:** O CSV dá os itens 226 e 741 como resolvidos, mas ainda há componentes que só o próprio arquivo (ou o teste) conhece. O fab-variants.tsx foi apagado no #1465 e devolvido no #1708 sem nenhuma tela que o use. [Scan do anexo repetido no HEAD: src/components/ui/fab-variants.tsx…]
  - **OBS-E-06:** Ainda há código do front que nunca roda: cerca de 50 funções sem nenhum uso e 24 usadas só em teste, além de dois arquivos órfãos. Confunde quem mantém e infla a cobertura de código. [Recontagem de exports-sem-consumidor.csv no HEAD: 49 valores sem uso nem no próprio arquivo e 24 só em teste…]
- **Escopo — fazer:**
  1. Repetir o scan descrito em `anexos/scan-orfaos.md` antes de mexer.
  2. Apagar os componentes listados e os testes que só cobrem eles.
  3. Citar na PR a #1708, para o `fab-variants` não voltar.
- **Escopo — NÃO fazer:** manter `wcag.ts`, `schemas.generated.ts` e os itens que o 250 mandou preservar.
- **Arquivos/objetos esperados:** `src/components/ui/fab-variants.tsx`; `src/components/ui/floating-action-button.tsx`; `src/components/ui/__tests__/fab-variants.test.tsx`; `src/components/ui/data-refresh-indicator.tsx`; `src/components/ui/dataRefreshIndicator/LiveIndicator.tsx`; `src/components/ui/dataRefreshIndicator/SyncStatusBadge.tsx`; `src/components/ErrorBoundary.tsx`; `src/components/pwa/OfflineIndicator.tsx`; `src/components/ui/hover-preview.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Scan repetido → 0 dos nomes listados em OBS-A-01
  - [ ] `npx tsc -b` e `npx vitest run src/components` → verdes
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: telas de Pedidos e Motoristas abrem sem erro no console (captura ou log)
  - [ ] Inventário atualizado: OBS-A-01 → resolvido (E063)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E064 — Remover funções de tela sem uso e marcar as que ficam

- **Rastreio:** OBS-A-02 (A_frontend.md §5.3; scan-orfaos.md; orfaos-exports.csv (categorias B e C)) · OBS-E-06 (docs/auditorias/orfaos-2026-12-17/README.md seções 2 e 3; orfaos-arquivos.csv)
- **Onda / ordem:** Onda 4 · depois de E035, E063 · paralelizável com E065, E066, E067, E068
- **Objetivo de negócio:** a cobertura de testes mede o que roda de verdade.
- **Tipo:** código-front · **Risco:** R0 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):**
  - **OBS-A-02:** Depois da triagem do item 250 ainda sobram hooks e formatadores que nenhuma tela usa; o useDataRefresh hoje não é importado por ninguém. Quatro deles têm decisão registrada de ficar, e essa decisão não está escrita no código. [Scan no HEAD: src/hooks/useDataRefresh.ts e useSystemHealth.ts sem import…]
  - **OBS-E-06:** Ainda há código do front que nunca roda: cerca de 50 funções sem nenhum uso e 24 usadas só em teste, além de dois arquivos órfãos. Confunde quem mantém e infla a cobertura de código. [Recontagem de exports-sem-consumidor.csv no HEAD: 49 valores sem uso nem no próprio arquivo e 24 só em teste…]
- **Escopo — fazer:**
  1. Apagar os hooks sem consumidor que não estão na lista de manter do item 250.
  2. Nos quatro mantidos, uma linha de comentário com o motivo.
  3. Atualizar `exports-sem-consumidor.csv`.
- **Escopo — NÃO fazer:** não apagar os quatro preservados.
- **Arquivos/objetos esperados:** `src/hooks/useDataRefresh.ts`; `src/hooks/useSystemHealth.ts`; `src/hooks/systemHealth.test.ts`; `src/hooks/useFuseSearch.ts`; `src/hooks/useContextualHints.ts`; `src/hooks/useRealtimeSubscriptions.ts`; `src/hooks/useAccessibility.tsx`; `src/hooks/useOfflineStorage.ts`; `src/hooks/useCacheViews.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] `git grep` de cada nome apagado → 0
  - [ ] `npx tsc -b` e `npx vitest run src/hooks` → verdes
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: painel e mapa abrem sem erro no console (captura ou log)
  - [ ] Inventário atualizado: OBS-A-02, OBS-E-06 → resolvido (E064)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E065 — Apagar regras, roteador e restos de proxy que só os testes executam

- **Rastreio:** OBS-A-03 (A_frontend.md §5.2; orfaos-arquivos.csv; orfaos-exports.csv) · OBS-A-04 (A_frontend.md §4 (@deprecated do envelope do proxy legado)) · OBS-J-07 (anexo J §8 e quadro final (etapa 98); anexo I §4; resíduo do item 62)
- **Onda / ordem:** Onda 4 · depois de E013, E050 · paralelizável com E063, E064, E066, E067
- **Objetivo de negócio:** o teste verde protege a regra que está em produção.
- **Tipo:** código-front + edge function · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):**
  - **OBS-A-03:** lalamoveGuards.ts inteiro, isTerminalStatus de lalamoveOrderEdit.ts e validateSpecialRequests/SPECIAL_REQUESTS_BY_VEHICLE só rodam em teste. São segundas cópias de regra (inclusive a matriz de serviços extras por veículo), então o teste verde não… [Scan no HEAD: src/lib/lalamoveGuards.ts só é importado por src/lib/__tests__/lalamoveCanonical.test.ts…]
  - **OBS-A-04:** O item 175 deixou o gateway funcionando sem o proxy externo, mas o código do proxy continua: tipos marcados @deprecated no front e, no gateway, o ramo que encaminha para ele quando dois segredos aparecem no ambiente. [src/lib/lalamoveUapiPayload.ts:26-29,34-39; src/lib/uapi-proxy.ts:29-36…]
  - **OBS-J-07:** shouldFallback passou a ser usado pelo job-worker, mas resolveChannels, applyQuietHours e suppressionReason só são chamadas nos testes. O plano de mensageria cita o silêncio por papel desses testes como prova da etapa 98. [supabase/functions/_shared/messaging/router.ts:132,254,359 (chamadas só em router.test.ts)…]
- **Escopo — fazer:**
  1. Apagar as cópias mortas e os casos de teste que só cobrem elas, mantendo validateScheduleAt (em uso por useNewOrderForm.ts:6).
  2. Conferir antes se algum caso de teste removido precisa migrar para a versão viva.
  3. Tirar lalamoveGuards.ts da lista do docs/agentes/lalamove-api.md.
  4. Remover body/formatted dos dois tipos e simplificar uapiData para ler só data.
  5. No gateway, apagar TARGETS e o ramo 'if (baseUrl && proxyKey)', deixando sempre routeAction.
  6. Não mexer no lalamove-token-refresh: lá o ramo de proxy foi mantido de propósito (nota do item em PENDENCIAS_DOCS_X_REALIDADE_2026-12-05.md:326).
  7. Confirmar que notify-driver, dispatch e quiet-hours.ts já cobrem canal, silêncio e supressão.
  8. Se cobrirem, apagar as três funções e seus testes e ajustar a evidência da etapa 98.
- **Escopo — NÃO fazer:** manter `validateScheduleAt`, que está em uso; não mexer em `lalamove-token-refresh`, onde o ramo foi mantido de propósito; manter `shouldFallback`, em uso pelo job-worker.
- **Arquivos/objetos esperados:** `src/lib/lalamoveGuards.ts`; `src/lib/__tests__/lalamoveCanonical.test.ts`; `src/lib/lalamoveOrderEdit.ts`; `src/lib/__tests__/lalamoveOrderEdit.test.ts`; `src/lib/lalamoveValidation.ts`; `src/lib/lalamoveValidation.test.ts`; `src/lib/lalamoveUapiPayload.ts`; `src/lib/uapi-proxy.ts`; `supabase/functions/lalamove-gateway/index.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] `git grep lalamoveGuards` → 0
  - [ ] `npx vitest run src/lib` → verde
  - [ ] `deno test --allow-all --no-check supabase/functions/lalamove-gateway/route.test.ts` → verde
  - [ ] `grep -rn "proxyKey" supabase/functions/lalamove-gateway` → 0
  - [ ] `git grep -nE "resolveChannels|applyQuietHours|suppressionReason" supabase/functions` → 0
  - [ ] `deno test --allow-all --no-check supabase/functions/_shared/messaging` → verde
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Run de "Deploy Edge Functions" verde (id registrado)
  - [ ] Em produção: criar cotação continua validando os serviços extras (captura ou log)
  - [ ] Inventário atualizado: OBS-A-03, OBS-A-04, OBS-J-07 → resolvido (E065)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela · link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; a Vercel publica a reversão. reverter a PR; o deploy das funções publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E066 — Ligar os tipos do barramento e tirar restos mortos do tema, da passkey e do build

- **Rastreio:** 702 (`itens.csv` de 14/12) · OBS-S-01 (scan-orfaos.md, script repetido no HEAD (arquivos novos, posteriores ao anexo)) · OBS-P-05 (docs/auditorias/PENDENCIAS_DOCS_X_REALIDADE_2026-12-05.md:757) · OBS-B-01 (B_edges.md §4 (passkey-login: allowedOrigins lido e nunca usado))
- **Onda / ordem:** Onda 4 · sem dependência direta · paralelizável com E064, E065, E067, E068
- **Objetivo de negócio:** ninguém se guia por trecho que não vale.
- **Tipo:** código-front + edge function · **Risco:** R2 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):**
  - **OBS-S-01:** O #1668 criou dois arquivos de tipos para o barramento, mas eles não entram no types.ts. O TypeScript segue sem conhecer essas tabelas e os arquivos não têm efeito. [src/integrations/supabase/types/barramento.tables.ts e views.barramento.tables.ts sem nenhum import (scan:…]
  - **OBS-P-05:** Sobraram dois blocos prefers-contrast: high, valor de rascunho antigo, com cores diferentes do bloco que vale (more). São código morto que confunde quem mexe no tema. [src/index.css:49-54 e :327-334 (high) contra :1011 (more); src/__tests__/contraste-alto.test.ts:26 só cobre o…]
  - **OBS-B-01:** Constante morta numa edge de login: quem lê acha que existe ali uma checagem de origem, e quem decide a origem é outro código. O limite por IP e a limpeza dos desafios (item 770) já foram entregues. [supabase/functions/passkey-login/index.ts:15-18 define allowedOrigins…]
  - **702:** Resta um arquivo de configuração com a verificação desligada; efeito mínimo, só cobre vite.config.ts. [tsconfig.node.json:17-18 (false); tsconfig.app.json:17-18 (true)]
- **Escopo — fazer:**
  1. Importar barramento_t e barramento_views_t em types.ts e somar em Tables e Views, como os outros arquivos da pasta.
  2. Rodar o typecheck e corrigir conflitos de nome, se houver.
  3. Apagar os dois blocos `prefers-contrast: high` de `src/index.css` e travar no teste.
  4. Apagar a constante `allowedOrigins` de `passkey-login/index.ts`.
  5. Ligar as duas verificações em `tsconfig.node.json`.
- **Escopo — NÃO fazer:** não editar os arquivos gerados; não mudar cores nem a conferência de origem da passkey.
- **Arquivos/objetos esperados:** `src/integrations/supabase/types/barramento.tables.ts`; `src/integrations/supabase/types/views.barramento.tables.ts`; `src/integrations/supabase/types.ts`; `src/index.css`; `src/__tests__/contraste-alto.test.ts`; `supabase/functions/passkey-login/index.ts`; `tsconfig.node.json`; `vite.config.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] `npx tsc -b` → 0 erro
  - [ ] `grep -c barramento src/integrations/supabase/types.ts` → 2 ou mais
  - [ ] `npx vitest run src/__tests__/contraste-alto.test.ts` → verde
  - [ ] `grep -c allowedOrigins supabase/functions/passkey-login/index.ts` → 0
  - [ ] Login por passkey com conta de teste → entra
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Run de "Deploy Edge Functions" verde (id registrado)
  - [ ] Em produção: aplicação abre sem erro no console (captura ou log)
  - [ ] Inventário atualizado: OBS-S-01, OBS-P-05, OBS-B-01, 702 → resolvido (E066)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela · link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; a Vercel publica a reversão. reverter a PR; o deploy das funções publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E067 — Decidir e executar: ver a posição do motorista no pedido ou retirar a função

- **Rastreio:** OBS-E-05 (docs/auditorias/orfaos-2026-12-17/README.md seção 4 (A9) e FECHAMENTO.md, "O…)
- **Onda / ordem:** Onda 4 · depois de E014 · paralelizável com E065, E066, E068, E069
- **Objetivo de negócio:** a função pronta serve a alguém ou deixa de pesar.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** D36 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **OBS-E-05:** A função para consultar a posição do motorista na Lalamove existe e está liberada, mas nenhuma tela a usa. O fechamento a deu como resolvida por engano. [supabase/functions/lalamove-api/index.ts:2139 e :1454; supabase/functions/lalamove-gateway/route.ts:143…]
- **Escopo — fazer:**
  1. Se aprovado, buscar a posição só com o pedido aberto e em andamento, com intervalo de 60 s ou mais e botão Atualizar.
  2. Se recusado, retirar a ação da edge, do gateway e do contrato.
- **Escopo — NÃO fazer:** não consultar a posição com o pedido fechado.
- **Arquivos/objetos esperados:** `supabase/functions/lalamove-api/index.ts`; `src/components/orders/orderDetail/TrackingSection.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Ligada: com o pedido aberto e em andamento, no máximo 1 chamada por 60 s
  - [ ] Retirada: `git grep -n "get-driver" supabase/functions src` → 0
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Run de "Deploy Edge Functions" verde (id registrado)
  - [ ] Em produção: primeiro comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: OBS-E-05 → resolvido (E067)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o deploy das funções publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E068 — Deixar um só botão Voltar no celular e encerrar a dúvida do gesto de arrastar

- **Rastreio:** 368, 468, 329 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 4 · depois de E012, E036 · paralelizável com E066, E067, E069, E070
- **Objetivo de negócio:** o atalho para o início volta a ficar sempre no mesmo lugar.
- **Tipo:** código-front + documentação · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D27 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **368:** A barra inferior do celular ainda troca 'Home' por 'Voltar' fora da tela inicial, repetindo o Voltar que o cabeçalho já mostra; o usuário perde o atalho fixo para o início. [src/components/layout/MobileBottomNav.tsx:78-84 e :104-113; o cabeçalho já tem BackButton em…]
  - **468:** O menu lateral do celular ainda tem um botão Voltar próprio, terceiro na mesma tela. [src/components/layout/MobileSidebar.tsx:133.]
  - **329:** Não existe o gesto de arrastar da borda para voltar no celular, e a decisão U7 não está registrada. [grep -rn useSwipeBack src = 0; docs/planos/PLANO_UX_NAVEGACAO_200_ETAPAS.md:133 (recomenda 'sim'…]
- **Escopo — fazer:**
  1. Fixar Início como primeiro item da barra de baixo e apagar o ramo `#back`.
  2. Tirar o Voltar do menu lateral.
  3. Atualizar os quadros `nav-mobile-*`.
  4. Com D27 = não: registrar na decisão U7 do plano de navegação, com data e motivo.
  5. Com D27 = sim: abrir trabalho próprio com a especificação do item 329.
- **Escopo — NÃO fazer:** não tirar o Voltar do cabeçalho; não implementar o gesto aqui.
- **Arquivos/objetos esperados:** `src/components/layout/MobileBottomNav.tsx`; `src/components/layout/MobileSidebar.tsx`; `e2e/mobile-shell.e2e.ts`; `docs/agentes/navegacao.md`; `docs/planos/PLANO_UX_NAVEGACAO_200_ETAPAS.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] `grep -n "#back" src/components/layout/MobileBottomNav.tsx` → 0
  - [ ] `grep -n BackButton src/components/layout/MobileSidebar.tsx` → 0
  - [ ] Teste de tela no celular encontra 1 botão "Voltar para" em `/orders`
  - [ ] A linha U7 do plano mostra a decisão com data
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: em 390 px, Pedidos mostra um só Voltar (captura ou log)
  - [ ] Inventário atualizado: 368, 468, 329 → resolvido (E068)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela · link da PR e saída dos comandos.
- **Rollback:** reverter a PR; a Vercel publica a reversão. reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E069 — Tirar as duas opções de mapa grátis sem garantia

- **Rastreio:** 203 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 4 · sem dependência direta · paralelizável com E067, E068, E070, E071
- **Objetivo de negócio:** o mapa não para de abrir por bloqueio de um servidor de terceiros.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D28 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **203:** As camadas grátis do mapa seguem buscando imagem direto dos servidores públicos do OpenStreetMap e da Esri, sem contrato; podem ser bloqueadas a qualquer momento. Só o aviso 'sem garantia' existe. [src/components/map/mapLayers.ts:273-282; src/components/map/MapProviderSelector.tsx:29-30.]
- **Escopo — fazer:**
  1. Conforme a decisão: (A) retirar as duas opções grátis do seletor e deixar Google/Mapbox; (B) trocar as URLs pelas de um fornecedor contratado, com chave restrita por domínio.
  2. Atualizar a CSP em vercel.json se o domínio mudar.
  3. Não criar proxy próprio antes de conferir os termos de uso de cada fonte.
- **Escopo — NÃO fazer:** não criar proxy próprio.
- **Arquivos/objetos esperados:** `src/components/map/mapLayers.ts`; `src/components/map/MapProviderSelector.tsx`; `docs/GEO_PROVIDERS.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] `grep -rn "tile.openstreetmap.org\|arcgisonline" src` → 0
  - [ ] `npx vitest run src/components/map` → verde
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: o seletor mostra só opções suportadas (captura ou log)
  - [ ] Inventário atualizado: 203 → resolvido (E069)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E070 — Desligar os fluxos antigos do n8n e tirar de lá a credencial do banco

- **Rastreio:** 881, 879, 315, 839, 880 (`itens.csv` de 14/12) · OBS-I-01 (anexo I §1, defeito 2 e achado 3; relacionado ao item 879, que só cobre…)
- **Onda / ordem:** Onda 4 · depois de E004 · paralelizável com E067, E068, E069, E072
- **Objetivo de negócio:** nenhum caminho paralelo cria pedido pago nem guarda acesso sem uso.
- **Tipo:** configuração/segredo/painel · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** D19 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):** detalhe reservado (regra 12); partir da linha do item em `itens.csv`.
  - **315:** Os 5 fluxos antigos de março nunca estiveram no repositório. Só dá para confirmar na instância n8n se ainda estão ativos. [n8n/workflows só tem f00 a f04 e o bundle, reescritos sem Bitrix24 em bcc425a3 (#1676)…]
  - **839:** Os JSON do repositório foram reescritos sem Bitrix24. Falta trocar os fluxos na instância n8n, que podem ser ainda os antigos. [bcc425a3 (#1676) reescreveu n8n/workflows/*; n8n/README.md 'Como importar' depende de ação manual…]
- **Escopo — fazer:**
  1. Exportar cópia dos fluxos ativos que citam Bitrix24 ou Lalamove para local privado.
  2. Desativar F00 a F04 e os de março; arquivar.
  3. Registrar lista e data em `n8n/README.md`.
  4. Conferir que nenhum workflow ativo usa a variável.
  5. Apagar `SUPABASE_SERVICE_ROLE_KEY` das variáveis do n8n.
- **Escopo — NÃO fazer:** não apagar os fluxos; não descrever aqui o acesso aos webhooks; não registrar o valor.
- **Arquivos/objetos esperados:** `n8n/README.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] Busca por `bitrix` e `LLM-F0` nos workflows ativos → 0
  - [ ] Execuções nos 7 dias seguintes → 0
  - [ ] A variável não aparece na lista do n8n
  - [ ] 0 workflow ativo com erro nas 24 h seguintes
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Inventário atualizado: 879, 315, 839, OBS-I-01, 880 → resolvido (E070)
- **Evidência a anexar no fechamento:** aprovação, estado antes e depois (sem valor de segredo) e prova do comportamento.
- **Rollback:** voltar ao estado anterior registrado.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).
