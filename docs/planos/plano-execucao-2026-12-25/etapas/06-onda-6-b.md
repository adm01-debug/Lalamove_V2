# Onda 6: cada pessoa vê e muda só o que deve, e nenhuma mudança entra sem passar pelas travas

Leia antes as regras globais (seção 4) em [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md).

### E107 — Passar as telas para a leitura decidida e aplicar no banco

- **Rastreio:** 796 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 6 · depois de E106 · paralelizável com E104, E105, E108, E109
- **Objetivo de negócio:** telefone de cliente e motorista só aparece inteiro para quem pode.
- **Tipo:** banco (DDL/RLS/rotina) · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D22 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):** detalhe reservado (regra 12); partir da linha do item em `itens.csv`.
- **Escopo — fazer:**
  1. Migrar as consultas do front para a função nova.
  2. Só depois aplicar a restrição, ou apagar as três visões.
- **Escopo — NÃO fazer:** não restringir antes de migrar todas as telas.
- **Arquivos/objetos esperados:** `supabase/migrations/` (arquivo novo); `src/hooks/`; `src/services/`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] PR aberta com o SQL e o caminho de volta, sem mergear
  - [ ] Estado anterior registrado (consulta; cópia em local privado se houver dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] `git grep -n "customer_phone" src/hooks src/services` → só pela função nova (se mascarar)
  - [ ] Consulta com conta de leitura devolve o que D22 definiu
  - [ ] Versão aplicada aparece em `supabase/migrations-ledger.txt`
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: primeiro comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: 796 → resolvido (E107)
- **Evidência a anexar no fechamento:** link da PR, aprovação, consultas de antes e depois e versão aplicada.
- **Rollback:** aplicar o SQL de volta da PR, com a mesma aprovação, e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E108 — Ligar as proteções de painel: senha forte, firewall e cabeçalhos atuais

- **Rastreio:** 257, 198 (`itens.csv` de 14/12) · OBS-P-03 (docs/auditorias/PENDENCIAS_DOCS_X_REALIDADE_2026-12-05.md:609 e :341…) · OBS-H-02 (anexo H §23; resíduo dos itens 85 e 92)
- **Onda / ordem:** Onda 6 · depois de E004, E058 · paralelizável com E106, E107, E109, E110
- **Objetivo de negócio:** senha vazada é recusada e o site usa a barreira que já está paga.
- **Tipo:** configuração/segredo/painel · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D23, D32 (seção 3) — bloqueia só os passos marcados com "espera"; o resto pode ser feito já
- **Contexto mínimo (da auditoria):**
  - **257:** Só a tela valida a senha (mínimo de 8 caracteres). Não há regra declarada no projeto Supabase e a política não está documentada; a renovação concorrente de sessão também não. [grep password/[auth em supabase/config.toml não acha configuração de senha…]
  - **OBS-P-03:** As duas proteções de conta que ficam na configuração do Supabase Auth nunca foram registradas como ligadas. Os itens 90 e 176 do CSV foram fechados só pela parte de banco; hoje a checagem de senha vazada existe apenas na tela. [src/components/auth/PasswordStrengthIndicator.tsx:38-52 (checagem só no front); grep por hook_password…]
  - **198:** No código há limite de taxa e lista de IP só no webhook da Lalamove e a guarda de rede em duas edges. O firewall da Vercel não é visível pelo repositório, e o próprio código registra que ele está bloqueado nesta conta. [vercel.json sem regra de firewall; supabase/migrations/20261228140000_network_access_guard.sql:9-10 diz que o…]
  - **OBS-H-02:** A política de conteúdo já é aplicada de verdade, mas o cabeçalho antigo de filtro de XSS continua na resposta. Ele está em desuso e não acrescenta proteção. [vercel.json:16 (X-XSS-Protection) e :20 (Content-Security-Policy ativa)]
- **Escopo — fazer:**
  1. Ligar no Auth do Supabase tamanho mínimo, letras e números e a recusa de senha vazada, se o plano permitir (espera D23).
  2. Descrever em `docs/SECURITY.md` a política e a renovação de sessão (espera D23).
  3. Abrir Vercel > projeto lalamove-v2 > Firewall e registrar o que o plano permite (espera D32).
  4. Ligar proteção contra bots e limite de requisições se estiver disponível (espera D32).
  5. Anotar o estado e a data em SECURITY_CHECKLIST.md (espera D32).
  6. Remover `X-XSS-Protection` de `vercel.json` e do que o cite.
- **Escopo — NÃO fazer:** não forçar troca das senhas atuais; não subir de plano sem aprovação; não mexer na política de conteúdo.
- **Arquivos/objetos esperados:** `docs/SECURITY.md`; `SECURITY_CHECKLIST.md`; `docs/agentes/deploy.md`; `vercel.json`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] Criar conta de teste com 6 caracteres pela API → `weak_password`
  - [ ] Seção "Política de senha" presente em `docs/SECURITY.md`
  - [ ] Data e regras ativas registradas em `SECURITY_CHECKLIST.md`
  - [ ] Página de login responde 200 depois de ligar
  - [ ] `curl -sI https://lalamove-v2.vercel.app | grep -ci x-xss-protection` → 0
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Inventário atualizado: 257, OBS-P-03, 198, OBS-H-02 → resolvido (E108)
- **Evidência a anexar no fechamento:** aprovação, estado antes e depois (sem valor de segredo) e prova do comportamento.
- **Rollback:** voltar ao estado anterior registrado.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E109 — Aplicar a lista de IPs e países onde o dono decidir

- **Rastreio:** 276 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 6 · depois de E004, E007 · paralelizável com E107, E108, E110, E111
- **Objetivo de negócio:** o bloqueio vale onde a tela diz que vale.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** D32 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **276:** O bloqueio passou a existir, mas só em duas edges (lalamove-api e evaluate-driver); as outras 33 não consultam a lista. As duas telas ainda avisam que a lista 'não é aplicada', o que deixou de ser verdade: cadastrar um IP hoje já pode barrar quem… [supabase/functions/_shared/networkGuard.ts; uso em lalamove-api/index.ts:1484 e evaluate-driver/index.ts…]
- **Escopo — fazer:**
  1. Com D32 = tudo: chamar `checkNetworkAccess` nas demais edges de usuário e avisar quando o próprio IP do administrador ficaria de fora.
  2. Com D32 = só entregas: fechar com a decisão registrada.
- **Escopo — NÃO fazer:** não bloquear a entrada de eventos da Lalamove.
- **Arquivos/objetos esperados:** `supabase/functions/_shared/networkGuard.ts`; `src/pages/IPWhitelistPage.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Com IP de teste bloqueado: 403 `NETWORK_ACCESS_DENIED` nas edges escolhidas
  - [ ] Entrada de eventos segue 200
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Run de "Deploy Edge Functions" verde (id registrado)
  - [ ] Em produção: primeiro comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: 276 → resolvido (E109)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o deploy das funções publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E110 — Fazer o banco, e não o computador do usuário, carimbar a última alteração

- **Rastreio:** 790 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 6 · depois de E001 · paralelizável com E108, E109, E112, E114
- **Objetivo de negócio:** o histórico não depende do relógio de cada máquina.
- **Tipo:** banco (DDL/RLS/rotina) + código-front · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):**
  - **790:** Dez tabelas ainda dependem do relógio do computador do usuário para gravar a última alteração. A PR #1740 traz os gatilhos, mas não foi mergeada. [Sem trigger de updated_at em lalamove_uapi_sessions, lalamove_webhook_config, geo_price_list, geo_usage…]
- **Escopo — fazer:**
  1. Atualizar a PR #1740 sobre a `main` com o dono dela, ou abrir outra se ela for fechada.
  2. Conferir que cobre as 10 tabelas do item.
  3. Remover `updated_at: new Date()` dos quatro hooks.
- **Escopo — NÃO fazer:** não escrever em branch de outro agente sem combinar; não mudar outros campos.
- **Arquivos/objetos esperados:** `supabase/migrations/` (arquivo novo); `src/hooks/useMessaging.ts`; `src/hooks/useGeoAdmin.ts`; `src/hooks/useAlertConfigurations.ts`; `src/hooks/useAlertSettings.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] PR aberta com o SQL e o caminho de volta, sem mergear
  - [ ] Estado anterior registrado (consulta; cópia em local privado se houver dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] `UPDATE` de teste sem `updated_at` muda a coluna para `now()` nas 10 tabelas
  - [ ] `git grep -n "updated_at: new Date" -- src/hooks` → 0
  - [ ] Versão aplicada aparece em `supabase/migrations-ledger.txt`
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: editar uma configuração mostra a hora do servidor (captura ou log)
  - [ ] Inventário atualizado: 790 → resolvido (E110)
- **Evidência a anexar no fechamento:** link da PR, aprovação, consultas de antes e depois e versão aplicada · link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** aplicar o SQL de volta da PR, com a mesma aprovação, e reverter a PR. reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E111 — Fazer o banco recusar status de mensagem que anda para trás

- **Rastreio:** 158 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 6 · depois de E048 · paralelizável com E108, E109, E112, E114
- **Objetivo de negócio:** mensagem lida não volta a aparecer como falha.
- **Tipo:** banco (DDL/RLS/rotina) · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):**
  - **158:** A regra de ordem dos status existe como função no banco, mas nenhum gatilho a usa. E as duas versões divergem: o código aceita 'lido' virar 'falhou', e a função do banco diz que 'lido' é final. [supabase/migrations/20261125120000_notification_ledger.sql:98-107 (função…]
- **Escopo — fazer:**
  1. Alinhar nextStatus à função do banco (read é terminal), com teste.
  2. Criar migration com trigger BEFORE UPDATE OF status em notification_messages que mantém o status antigo quando notification_status_transition_allowed for falsa (sem lançar erro).
  3. Cobrir no harness SQL: read->sent mantém read; queued->sent passa.
- **Escopo — NÃO fazer:** não lançar erro: manter o status antigo.
- **Arquivos/objetos esperados:** `supabase/migrations/` (arquivo novo); `supabase/functions/zapp-callback/payload.ts`; `supabase/functions/zapp-callback/payload.test.ts`; `supabase/tests/02_scenarios.sql`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] PR aberta com o SQL e o caminho de volta, sem mergear
  - [ ] Estado anterior registrado (consulta; cópia em local privado se houver dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] `bash supabase/tests/run.sh` → verde: `read` → `sent` mantém `read`; `queued` → `sent` passa
  - [ ] `SELECT tgname FROM pg_trigger WHERE tgrelid='notification_messages'::regclass AND tgname LIKE '%transition%'` → 1 linha
  - [ ] Versão aplicada aparece em `supabase/migrations-ledger.txt`
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Run de "Deploy Edge Functions" verde (id registrado)
  - [ ] Em produção: primeiro comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: 158 → resolvido (E111)
- **Evidência a anexar no fechamento:** link da PR, aprovação, consultas de antes e depois e versão aplicada.
- **Rollback:** aplicar o SQL de volta da PR, com a mesma aprovação, e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E112 — Liberar o cabeçalho de versão e fazer a tela pedir a versão nova

- **Rastreio:** 270 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 6 · depois de E006, E060 · paralelizável com E109, E110, E111, E115
- **Objetivo de negócio:** o sistema deixa de usar a versão que vai acabar.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):**
  - **270:** A data 31/12 não derruba nada sozinha: ela só aparece no aviso das respostas, nenhum código recusa a v1. O tráfego v1 é todo interno (tela e crons). Falta adiar a data ou migrar, e a migração tem um pré-requisito não documentado: o cabeçalho da… [supabase/functions/_shared/contract.ts:20 e :47, com sunsetDate usado só em :100-108 e :263-265…]
- **Escopo — fazer:**
  1. Incluir `x-contract-version` nos cabeçalhos permitidos de `_shared/cors.ts` e publicar as edges.
  2. Depois do deploy, mandar a versão 2 no cliente do front.
- **Escopo — NÃO fazer:** não inverter a ordem: o navegador recusaria as chamadas.
- **Arquivos/objetos esperados:** `supabase/functions/_shared/cors.ts`; `src/integrations/supabase/client.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] `OPTIONS` de uma edge lista `x-contract-version`
  - [ ] `SELECT contract_version,sum(request_count) FROM contract_version_usage WHERE usage_date=current_date GROUP BY 1` mostra versão 2 vinda da tela
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Run de "Deploy Edge Functions" verde (id registrado)
  - [ ] Em produção: primeiro comportamento acima repetido, com log ou consulta anexados
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o deploy das funções publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E113 — Fazer as rotinas do banco pedirem a versão nova

- **Rastreio:** 270 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 6 · depois de E112 · paralelizável com E109, E115, E116, E117
- **Objetivo de negócio:** as rotinas não param quando a versão antiga acabar.
- **Tipo:** banco (DDL/RLS/rotina) · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):**
  - **270:** A data 31/12 não derruba nada sozinha: ela só aparece no aviso das respostas, nenhum código recusa a v1. O tráfego v1 é todo interno (tela e crons). Falta adiar a data ou migrar, e a migração tem um pré-requisito não documentado: o cabeçalho da… [supabase/functions/_shared/contract.ts:20 e :47, com sunsetDate usado só em :100-108 e :263-265…]
- **Escopo — fazer:**
  1. Migration que faz `invoke_edge` mandar `x-contract-version: 2`.
- **Escopo — NÃO fazer:** não mudar horários.
- **Arquivos/objetos esperados:** `supabase/migrations/` (arquivo novo)
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] PR aberta com o SQL e o caminho de volta, sem mergear
  - [ ] Estado anterior registrado (consulta; cópia em local privado se houver dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] Todas as rotinas com sucesso nas 24 h seguintes
  - [ ] Versão 1 perto de 0 em `contract_version_usage` do dia seguinte
  - [ ] Versão aplicada aparece em `supabase/migrations-ledger.txt`
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Em produção: primeiro comportamento acima repetido, com log ou consulta anexados
- **Evidência a anexar no fechamento:** link da PR, aprovação, consultas de antes e depois e versão aplicada.
- **Rollback:** aplicar o SQL de volta da PR, com a mesma aprovação, e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E114 — Tornar a versão nova o padrão depois de 30 dias medidos

- **Rastreio:** 270 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 6 · depois de E113 · paralelizável com E111, E115, E116, E117
- **Objetivo de negócio:** a versão antiga acaba sem quebrar nada.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D01 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **270:** A data 31/12 não derruba nada sozinha: ela só aparece no aviso das respostas, nenhum código recusa a v1. O tráfego v1 é todo interno (tela e crons). Falta adiar a data ou migrar, e a migração tem um pré-requisito não documentado: o cabeçalho da… [supabase/functions/_shared/contract.ts:20 e :47, com sunsetDate usado só em :100-108 e :263-265…]
- **Escopo — fazer:**
  1. Conferir 30 dias com versão 1 em 0 e então mudar `DEFAULT_VERSION`.
- **Escopo — NÃO fazer:** não mudar antes dos 30 dias.
- **Arquivos/objetos esperados:** `supabase/functions/_shared/contract.ts`; `docs/API_CONTRACTS.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Soma de versão 1 nos últimos 30 dias → 0 antes da mudança
  - [ ] `contract.test.ts` → verde
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Run de "Deploy Edge Functions" verde (id registrado)
  - [ ] Em produção: primeiro comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: 270 → resolvido (E114)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o deploy das funções publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E115 — Tornar obrigatórias as travas de migration e de funções e ajustar a fila de merge

- **Rastreio:** 300, 17, 829 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 6 · depois de E001 · paralelizável com E111, E112, E113, E114
- **Objetivo de negócio:** mudança que quebraria a produção não entra.
- **Tipo:** configuração/segredo/painel + CI/workflow + teste automatizado · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D29 (seção 3) — bloqueia só os passos marcados com "espera"; o resto pode ser feito já
- **Contexto mínimo (da auditoria):**
  - **300:** O gate de migration pendente roda em toda PR e o ledger hoje cobre 100% dos arquivos. Falta torná-lo obrigatório: vermelho, ele ainda não impede o merge. [.github/workflows/ci.yml:358-440 job migrations-gate; comparação feita hoje: 0 arquivos de…]
  - **17:** O deno check de todas as edges já roda em toda PR. Faltam duas coisas: nenhum lint cobre supabase/functions, e o job não está entre os checks obrigatórios (não impede o merge). [.github/workflows/ci.yml:231-253 job edge-typecheck com `deno check` nos index.ts (commit d650c83c, #1310)…]
  - **829:** O README foi corrigido, mas a ferramenta de fila de merge ainda parte da ideia de que a main não tem proteção: o código devolve lista vazia de checks obrigatórios. [scripts/ci/fila-merge.mjs:19-24 e :76-78; scripts/ci/fila-merge.unit.mjs:17 e :39…]
- **Escopo — fazer:**
  1. Incluir "Migrations da PR ja estao em producao" e "Deno Check das edge functions" nos checks obrigatórios da `main` (espera D29).
  2. Atualizar `docs/agentes/github-ci.md` e o baseline (espera D29).
  3. Passo `deno lint supabase/functions` no trabalho de tipos, com a dívida atual congelada numa lista (espera D29).
  4. Regerar `docs/ci/README.md` (espera D29).
  5. Fazer checksObrigatorios() ler os 10 nomes do baseline versionado e atualizar comentário e testes.
  6. Se ninguém usa o script, removê-lo com o teste e a linha do README.
- **Escopo — NÃO fazer:** não tirar nenhum check atual; não corrigir a dívida antiga aqui; não mudar a proteção da `main`.
- **Arquivos/objetos esperados:** `docs/agentes/github-ci.md`; `scripts/ci/github-settings-baseline.json`; `.github/workflows/ci.yml`; `docs/ci/README.md`; `scripts/ci/fila-merge.mjs`; `scripts/ci/fila-merge.unit.mjs`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] API de proteção da `main` lista 12 checks
  - [ ] `node scripts/ci/github-settings-guard.mjs` → verde
  - [ ] Run da PR com o passo novo verde
  - [ ] Arquivo de teste com erro novo → vermelho
  - [ ] `node --test scripts/ci/fila-merge.unit.mjs` → verde lendo os nomes do baseline, ou arquivo ausente com a linha do README removida
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Inventário atualizado: 300, 17, 829 → resolvido (E115)
- **Evidência a anexar no fechamento:** aprovação, estado antes e depois (sem valor de segredo) e prova do comportamento · link da PR, aprovação e id do run · link da PR e log da esteira.
- **Rollback:** voltar ao estado anterior registrado. reverter a PR e regerar `docs/ci/README.md`. reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E116 — Conferir tipos nos testes das funções e testar só depois de publicar

- **Rastreio:** 891, 67 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 6 · depois de E115 · paralelizável com E111, E112, E113, E114
- **Objetivo de negócio:** o teste avalia a versão nova e não passa por engano.
- **Tipo:** CI/workflow · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D29 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **891:** A CI já usa Deno 2 e o código das edges tem checagem de tipo. Só os arquivos de teste continuam rodando com --no-check, e a versão do Deno em produção segue sem registro. [ci.yml:506 `deno test ... --no-check`; ci.yml:231-253 edge-typecheck cobre só os index.ts…]
  - **67:** O teste que chama as edges publicadas roda na main logo depois dos testes de contrato, sem esperar o deploy das edges do mesmo commit. Pode reprovar (ou aprovar) testando a versão antiga. [.github/workflows/ci.yml:563-570 edge-integration-tests com `needs: contract-tests` e if refs/heads/main…]
- **Escopo — fazer:**
  1. Rodar `deno check` nos `*.test.ts`, corrigir os erros e tirar o `--no-check`.
  2. Registrar a versão do Deno da produção em `supabase/config.toml`.
  3. Mover os testes de integração para um job do deploy-edges.yml com `needs: deploy` (preferível) ou fazer o job do ci.yml esperar o run de deploy-edges do mesmo SHA pela API, com limite de tempo e pulo quando o commit não toca supabase/functions.
  4. Regerar docs/ci/README.md.
- **Escopo — NÃO fazer:** não apagar teste para passar; não aumentar o tempo da esteira nas PRs.
- **Arquivos/objetos esperados:** `.github/workflows/ci.yml`; `supabase/config.toml`; `.github/workflows/deploy-edges.yml`; `docs/ci/README.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] `grep -c -- "--no-check" .github/workflows/ci.yml` → 0 em comandos
  - [ ] Trabalho "Deno Contract Tests" verde
  - [ ] Num merge que muda uma função, o teste começa depois do fim do run "Deploy Edge Functions" do mesmo SHA
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Inventário atualizado: 891, 67 → resolvido (E116)
- **Evidência a anexar no fechamento:** link da PR, aprovação e id do run.
- **Rollback:** reverter a PR e regerar `docs/ci/README.md`.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E117 — Fazer o inventário e o custo da esteira se atualizarem sozinhos

- **Rastreio:** 208, 820, 206, 710 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 6 · sem dependência direta · paralelizável com E111, E112, E113, E114
- **Objetivo de negócio:** os números sobre o sistema não envelhecem esperando um clique.
- **Tipo:** CI/workflow · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D29 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **208:** A PR automática do inventário semanal continua nascendo sem CI e precisa ser fechada e reaberta à mão. A solução já existe no próprio repo: o workflow do grafo libera os checks e liga o auto-merge sem token novo. [.github/workflows/inventario-estado-semanal.yml:20-23 e corpo da PR ainda mandam fechar e reabrir…]
  - **820:** O retrato foi regerado em 22/12 e está fiel (35 edges, sem Bitrix). A rotina semanal ainda depende de alguém fechar e reabrir a PR. [inventario/estado/edges.json total 35, gerado_em 2026-12-22, igual às 35 pastas de supabase/functions…]
  - **206:** O README gerado na branch contexto ainda diz que as pastas são regeradas 'a cada 10 min', mas a rotina é diária. O mesmo workflow também afirma que o repo é privado e que a main não tem proteção, o que não vale mais. [.github/workflows/contexto.yml:446-447 ('regeradas a cada / 10 min') contra cron '3 6 * * *' no mesmo…]
  - **710:** O script sabe gerar o arquivo de custos, mas nenhum workflow o gera. docs/ci/kpi.json não existe e as colunas de custo e falha seguem vazias. [.github/workflows/kpi-actions.yml roda só --publicar; scripts/ci/actions-kpi.mjs:21-29 e :262 (--kpi-json)…]
- **Escopo — fazer:**
  1. Copiar para o inventário a permissão actions: write e os passos de aprovar os runs em action_required e de auto-merge do graphify-diario.yml, usando steps.pull-request.outputs.
  2. Atualizar o cabeçalho e o corpo da PR e regerar docs/ci/README.md.
  3. Nada além do item 208.
  4. Depois dele, disparar o workflow para atualizar banco.json com as migrations aplicadas em 24 e 25/12.
  5. Trocar '10 min' por 'dia (06:03 UTC) e a cada push na main que toque o código' no heredoc do README. Corrigir no cabeçalho as frases sobre repo privado e ausência de branch protection.
  6. Fazer o workflow semanal gerar docs/ci/kpi.json e abrir PR com ele e o README regenerado, no mesmo padrão do graphify-diario.yml.
  7. Alternativa: tirar as duas colunas.
- **Escopo — NÃO fazer:** não usar token novo; não mudar o horário; não criar painel novo.
- **Arquivos/objetos esperados:** `.github/workflows/inventario-estado-semanal.yml`; `docs/ci/README.md`; `.github/workflows/contexto.yml`; `.github/workflows/kpi-actions.yml`; `scripts/ci/actions-kpi.mjs`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] Disparo manual com mudança: os checks rodam e a PR é mergeada sem ação humana
  - [ ] `inventario/estado/banco.json` com data posterior a 25/12
  - [ ] `grep -an "10 min" .github/workflows/contexto.yml` → 0
  - [ ] README gerado na branch de contexto diz "por dia"
  - [ ] `docs/ci/kpi.json` existe e a PR semanal o atualiza
  - [ ] Colunas de custo e falha do README preenchidas
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Inventário atualizado: 208, 820, 206, 710 → resolvido (E117)
- **Evidência a anexar no fechamento:** link da PR, aprovação e id do run.
- **Rollback:** reverter a PR e regerar `docs/ci/README.md`.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).
