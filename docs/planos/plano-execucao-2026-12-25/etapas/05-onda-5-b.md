# Onda 5: chaves, mapas e um ambiente de teste separado, que destravam o resto

Leia antes as regras globais (seção 4) em [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md).

### E087 — Trocar as chaves do banco numa janela combinada e marcar a próxima troca

- **Rastreio:** 262, 264, 295 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 5 · depois de E086 · paralelizável com E083, E084, E088, E090
- **Objetivo de negócio:** as chaves antigas deixam de valer e a troca vira rotina.
- **Tipo:** configuração/segredo/painel + documentação · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D11 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):** detalhe reservado (regra 12); partir da linha do item em `itens.csv`.
- **Escopo — fazer:**
  1. Mergear ou fechar antes a PR #1741, que tira a dependência da chave antiga.
  2. Conferir consumidores externos na Vercel e no GitHub.
  3. Trocar e desativar as antigas.
  4. Preencher "próxima troca" em `docs/SECURITY.md` e criar a issue com a data.
- **Escopo — NÃO fazer:** não trocar fora da janela; não criar automação que troque chave sozinha.
- **Arquivos/objetos esperados:** `docs/pendencias/P-04-rotacionar-jwt-secret-painel.md`; `docs/agentes/banco.md`; `docs/SECURITY.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] Chave antiga em `/rest/v1/` → 401
  - [ ] 0 cron com 401 nas 24 h seguintes
  - [ ] Data registrada em P-04
  - [ ] Todas as linhas da tabela com data de próxima troca
  - [ ] Issue aberta com o prazo
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Inventário atualizado: 262, 264, 295 → resolvido (E087)
- **Evidência a anexar no fechamento:** aprovação, estado antes e depois (sem valor de segredo) e prova do comportamento · link da PR e saída dos comandos.
- **Rollback:** voltar ao estado anterior registrado. reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E088 — Fazer o banco ser recriado do zero sem erro

- **Rastreio:** 784 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 5 · depois de E001 · paralelizável com E084, E085, E086, E087
- **Objetivo de negócio:** dá para montar um ambiente de teste e recuperar o sistema.
- **Tipo:** banco (preparação, sem aplicar) · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):**
  - **784:** Tabelas, colunas, gatilhos e crons do Bitrix24 saíram da produção. Sobram: duas tabelas de arquivo, a RPC enfileirar_job que voltou a aceitar os tipos bitrix (o banco recusa depois, com erro cru), 'bitrix24' em dois CHECKs de canal, e três… [supabase/migrations/20261221150000_descomissiona_bitrix24.sql:207-216 no ledger (296)…]
- **Escopo — fazer:**
  1. Rodar todas as migrations num Postgres descartável e registrar cada parada.
  2. Tornar condicional à existência da coluna o trecho das três migrations que citam colunas já apagadas.
- **Escopo — NÃO fazer:** não mudar o efeito em produção: essas versões já constam no ledger.
- **Arquivos/objetos esperados:** `supabase/migrations/20261229000000_alerta_canal_zapp_substitui_bitrix.sql`; `supabase/migrations/20261231100000_zapp_grupos_colaboradores.sql`; `supabase/migrations/20261231200000_escalonamento_inclui_canal_zapp.sql`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] PR aberta com o SQL e o caminho de volta, sem mergear
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] Replay completo num banco vazio termina com 0 erro (log anexado)
  - [ ] PR mergeada na `main` com checks verdes
- **Evidência a anexar no fechamento:** link da PR, aprovação e saída do teste em banco descartável.
- **Rollback:** fechar a PR; nada foi aplicado.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E089 — Criar o ambiente separado para testes

- **Rastreio:** 293, 292 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 5 · depois de E088 · paralelizável com E082, E083, E084, E086
- **Objetivo de negócio:** teste não mexe mais em dado real.
- **Tipo:** configuração/segredo/painel · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D16 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **293:** detalhe reservado (regra 12).
  - **292:** O endereço da API já é configurável e há uma etiqueta de ambiente, mas é um só por projeto: não dá para usar o sandbox sem tirar a produção do ar. Faltam as credenciais de teste e a escolha por ambiente. [supabase/functions/lalamove-api/index.ts:53-55 (uma chave, um segredo…]
- **Escopo — fazer:**
  1. Criar o projeto de homologação e aplicar as migrations.
  2. Pedir à Lalamove a credencial de teste e cadastrá-la só nesse projeto, com a URL de teste.
- **Escopo — NÃO fazer:** nunca usar chave de produção nele.
- **Arquivos/objetos esperados:** `docs/agentes/banco.md`; `docs/LALAMOVE_API_V3.md`; `.env.example`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] `GET /rest/v1/` do projeto novo → 200
  - [ ] Ação `cities` com a chave de teste → 200 no endereço de teste da Lalamove
  - [ ] PR mergeada na `main` com checks verdes
- **Evidência a anexar no fechamento:** aprovação, estado antes e depois (sem valor de segredo) e prova do comportamento.
- **Rollback:** voltar ao estado anterior registrado.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E090 — Impedir que chave de teste e endereço de produção se misturem

- **Rastreio:** 292 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 5 · depois de E089 · paralelizável com E086, E087, E091, E093
- **Objetivo de negócio:** um pedido de teste nunca vira corrida paga.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D16 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **292:** O endereço da API já é configurável e há uma etiqueta de ambiente, mas é um só por projeto: não dá para usar o sandbox sem tirar a produção do ar. Faltam as credenciais de teste e a escolha por ambiente. [supabase/functions/lalamove-api/index.ts:53-55 (uma chave, um segredo…]
- **Escopo — fazer:**
  1. Módulo que valida o trio endereço, chave e ambiente na partida da edge e recusa par trocado.
- **Escopo — NÃO fazer:** não aceitar dois ambientes no mesmo projeto.
- **Arquivos/objetos esperados:** `supabase/functions/lalamove-api/index.ts`; `supabase/functions/lalamove-webhook/index.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Teste: chave de teste com endereço de produção → recusa; o inverso → recusa
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Run de "Deploy Edge Functions" verde (id registrado)
  - [ ] Em produção: primeiro comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: 292 → resolvido (E090)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o deploy das funções publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E091 — Apontar os testes automáticos e a prévia para o ambiente de teste

- **Rastreio:** 293 (`itens.csv` de 14/12) · OBS-N-06 (docs/ANALISE_EXAUSTIVA_E_PLANO_INTEGRACAO_2026-11-21.md:544)
- **Onda / ordem:** Onda 5 · depois de E004, E089 · paralelizável com E086, E087, E090, E092
- **Objetivo de negócio:** os testes e as prévias de cada mudança param de usar a produção.
- **Tipo:** CI/workflow + configuração/segredo/painel · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D16 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):** detalhe reservado (regra 12); partir da linha do item em `itens.csv`.
- **Escopo — fazer:**
  1. Trocar os secrets dos três trabalhos que batem na produção pelos do ambiente novo.
  2. Atualizar `docs/agentes/github-ci.md`.
  3. Apontar as variáveis de Preview para o ambiente de teste.
  4. Se D16 = não criar, registrar em `docs/agentes/deploy.md` a regra de uso da prévia.
- **Escopo — NÃO fazer:** não afrouxar teste para passar; não mudar variáveis de Production.
- **Arquivos/objetos esperados:** `.github/workflows/ci.yml`; `.github/workflows/e2e-autenticado.yml`; `docs/agentes/github-ci.md`; `docs/agentes/deploy.md`; `scripts/ci/vercel-env-baseline.json`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] Nenhum trabalho de teste referencia os secrets de produção
  - [ ] Run verde com a URL do ambiente de teste no log
  - [ ] Destino das variáveis de Preview registrado
  - [ ] Regra escrita em `docs/agentes/deploy.md`
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Inventário atualizado: 293, OBS-N-06 → resolvido (E091)
- **Evidência a anexar no fechamento:** link da PR, aprovação e id do run · aprovação, estado antes e depois (sem valor de segredo) e prova do comportamento.
- **Rollback:** reverter a PR e regerar `docs/ci/README.md`. voltar ao estado anterior registrado.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E092 — Trocar os exemplos inventados por respostas reais da Lalamove

- **Rastreio:** 291, 180 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 5 · depois de E090 · paralelizável com E087, E091, E093, E094
- **Objetivo de negócio:** se a Lalamove mudar o formato, o teste acusa.
- **Tipo:** teste automatizado · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** D16 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **291:** A pasta de fixtures do webhook existe desde 14/12, mas os 5 eventos foram reconstruídos do código, não capturados. O contrato real da Lalamove segue sem prova. [supabase/functions/lalamove-webhook/fixtures/ (5 JSON + contract.test.ts), commit fbd220b4 (#1043)…]
  - **180:** Os testes de contrato existem e há fixtures em arquivo, mas todas foram reconstruídas a partir do código, não capturadas da Lalamove. Se a Lalamove mudar o formato, os testes continuam verdes. [supabase/functions/lalamove-webhook/fixtures/contract.test.ts:1-4 diz 'nao sao capturas de rede (nao ha…]
- **Escopo — fazer:**
  1. Simular um pedido completo no ambiente de teste e guardar cotação, pedido, consulta, motorista, cancelamento e eventos.
  2. Trocar nome, telefone, placa, endereço e assinatura por valores fictícios.
  3. Manter os exemplos antigos como casos de borda.
- **Escopo — NÃO fazer:** não versionar dado real.
- **Arquivos/objetos esperados:** `supabase/functions/lalamove-webhook/fixtures/contract.test.ts`; `supabase/functions/_shared/contract.fixtures.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Cada fixture nova tem `_nota` com a data da captura
  - [ ] `deno test --allow-net --allow-env --allow-read supabase/functions/lalamove-webhook/fixtures supabase/functions/_shared/contract.test.ts` → verde
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Inventário atualizado: 291, 180 → resolvido (E092)
- **Evidência a anexar no fechamento:** link da PR e log da esteira.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E093 — Testar o sistema toda noite com uma conta de cada papel

- **Rastreio:** 58, 242, 340 (`itens.csv` de 14/12) · OBS-E-09 (docs/pendencias/P-05-e2e-autenticado-ci.md, "O furo" e "O que falta")
- **Onda / ordem:** Onda 5 · depois de E091 · paralelizável com E086, E087, E090, E092
- **Objetivo de negócio:** os testes param de ser pulados e o sistema é testado como administrador, gerente, operador e leitura.
- **Tipo:** teste automatizado + CI/workflow · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D17 (seção 3) — bloqueia só os passos marcados com "espera"; o resto pode ser feito já
- **Contexto mínimo (da auditoria):**
  - **58:** O workflow autenticado por papel existe e reprova sem credencial, mas não dá para confirmar pelo repositório se os 4 usuários de teste estão cadastrados. Mesmo com eles, 3 testes de rbac.e2e.ts e 1 de MFA continuam pulados, porque leem outra… [.github/workflows/e2e-autenticado.yml:41-63 (8 secrets E2E_*)…]
  - **242:** Os testes de unidade do useGeo existem e há um job de E2E autenticado, mas ele falha de propósito até existirem os usuários de teste. Mesmo com eles, o teste do mapa ao vivo continuaria pulado, porque ainda procura a sessão antiga da Lovable em vez… [src/hooks/__tests__/useGeo.test.ts e useGeo.contract.test.ts; .github/workflows/e2e-autenticado.yml exige…]
  - **OBS-E-09:** O teste da verificação em duas etapas nunca roda: lê uma sessão que nenhum workflow fornece, e o papel "mfa" previsto não tem credencial no E2E autenticado. Isso continua mesmo depois de o item 58 ser atendido. [e2e/mfa.e2e.ts:2 e :28-38 (getInjectedSession); e2e/helpers/papeis.ts:14-16…]
  - **340:** Produção tem 7 linhas em user_roles, mas o repo não mostra quais papéis. A suíte autenticada exige um usuário de teste por papel e fica vermelha sem as credenciais. [inventario/estado/banco.json (22/12): user_roles 7 linhas; .github/workflows/e2e-autenticado.yml exige…]
- **Escopo — fazer:**
  1. Trocar `getInjectedSession` por `estadoSeExistir(papel)` nos testes de papéis, de segundo fator e do mapa ao vivo.
  2. Criar as contas só de teste, uma por papel e uma com segundo fator, no ambiente de teste (espera D17).
  3. Cadastrar os secrets no GitHub e incluir a conta com segundo fator no workflow e na conferência (espera D17).
- **Escopo — NÃO fazer:** não criar usuário aqui; nunca usar conta de pessoa real.
- **Arquivos/objetos esperados:** `e2e/rbac.e2e.ts`; `e2e/mfa.e2e.ts`; `e2e/livemap-route.e2e.ts`; `e2e/helpers/auth.ts`; `e2e/helpers/papeis.ts`; `.github/workflows/e2e-autenticado.yml`; `scripts/ci/check-e2e-credenciais.mjs`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] `grep -rn "getInjectedSession" e2e/*.e2e.ts` → 0
  - [ ] Run de "E2E autenticado por papel" na `main` → verde com 0 pulado nos blocos autenticados
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Inventário atualizado: 58, 242, OBS-E-09, 340 → resolvido (E093)
- **Evidência a anexar no fechamento:** link da PR e log da esteira · link da PR, aprovação e id do run.
- **Rollback:** reverter a PR. reverter a PR e regerar `docs/ci/README.md`.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E094 — Comparar a aparência do Painel e de Pedidos a cada mudança

- **Rastreio:** 602 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 5 · depois de E093 · paralelizável com E086, E087, E090, E092
- **Objetivo de negócio:** mudança visual sem querer é barrada antes de chegar à equipe.
- **Tipo:** teste automatizado · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D17 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **602:** Login, cabeçalho e menus têm quadro de comparação; Dashboard e Pedidos continuam sem, então mudança visual nessas telas passa sem alarme. [e2e/visual.e2e.ts:102-117 pula sem sessão e sem .png; e2e/visual.e2e.ts-snapshots só tem 4 quadros de login…]
- **Escopo — fazer:**
  1. Gerar os quadros das duas telas no Ubuntu da esteira, com dado fictício do ambiente de teste.
  2. Versionar os `.png`.
- **Escopo — NÃO fazer:** nenhum quadro com dado de cliente.
- **Arquivos/objetos esperados:** `e2e/visual.e2e.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Os testes visuais de `/dashboard` e `/orders` → passed, não skipped
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Inventário atualizado: 602 → resolvido (E094)
- **Evidência a anexar no fechamento:** link da PR e log da esteira.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E095 — Verificar a Onda 5

- **Rastreio:** 271, 293, 262, 58 (`itens.csv` de 14/12) e os demais IDs da onda
- **Onda / ordem:** Onda 5 · depois de E078–E094 · sequencial
- **Objetivo de negócio:** provar que as chaves novas funcionam e que o teste não toca a produção.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** fecha a onda: reúne E078–E094; os IDs acima são os de maior impacto.
- **Escopo — fazer:**
  1. Conferir mapa, busca e rota em produção com as chaves novas.
  2. Conferir que um run completo de testes não criou linha no banco de produção.
- **Escopo — NÃO fazer:** não corrigir aqui o que falhar.
- **Arquivos/objetos esperados:** `.github/workflows/ci.yml`; `.github/workflows/e2e-autenticado.yml`; `playwright.config.ts`; `e2e/rbac.e2e.ts`; `e2e/mfa.e2e.ts`; `e2e/helpers/papeis.ts`; `scripts/ci/check-e2e-credenciais.mjs`; `docs/MAPBOX.md`; `docs/GEO_PENDENCIAS.md`
- **Checklist de conclusão:**
  - [ ] Mapa, busca e rota → 200
  - [ ] `SELECT count(*)` de pedidos da produção igual antes e depois de um run de testes
  - [ ] Tabela etapa × resultado × prova
  - [ ] Resultado registrado no plano + decisão de fluxo: seguir para E096 / fechar item / reabrir a etapa de origem
- **Evidência a anexar no fechamento:** saída das consultas e comandos, com data e hora.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).
