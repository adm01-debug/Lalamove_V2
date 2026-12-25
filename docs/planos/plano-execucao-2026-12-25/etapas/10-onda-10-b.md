# Onda 10: sai do banco e do repositório o que ninguém usa, com cópia e aprovação

Leia antes as regras globais (seção 4) em [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md).

### E184 — Arquivar as branches antigas cujo conteúdo já está na `main`

- **Rastreio:** OBS-E-04 (docs/auditorias/branches-vivas-2026-12-22.md, "Veredito por branch")
- **Onda / ordem:** Onda 10 · depois de E001 · paralelizável com E182, E183, E185, E186
- **Objetivo de negócio:** a lista de branches volta a mostrar só trabalho vivo.
- **Tipo:** deleção com aprovação (branch ou conta) · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** D38 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **OBS-E-04:** As branches de trabalho continuam no GitHub mesmo com o conteúdo já na main: há 124 fora dos arquivos. As três que o documento mandou revalidar foram comparadas linha a linha e não têm trabalho perdido. [git branch -r sem "arquivo" = 124 linhas; comparação das linhas adicionadas: fix-lote-edge-front (27…]
- **Escopo — fazer:**
  1. Para cada branch incorporada, criar a tag `arquivo/<data>/<nome>` e apagar a branch.
  2. Atualizar `branches-vivas-2026-12-22.md`.
- **Escopo — NÃO fazer:** não tocar em branch com PR aberta nem na de outro agente em atividade.
- **Arquivos/objetos esperados:** `docs/auditorias/branches-vivas-2026-12-22.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] `git ls-remote --tags origin "arquivo/*"` com 1 tag por branch apagada
  - [ ] 0 PR aberta fechada por efeito da limpeza
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Inventário atualizado: OBS-E-04 → resolvido (E184)
- **Evidência a anexar no fechamento:** aprovação, lista do que saiu e consulta de antes e depois.
- **Rollback:** recriar a branch a partir da tag de arquivo.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E185 — Conferir e excluir a conta de teste já aprovada para exclusão

- **Rastreio:** OBS-E-15 (docs/pendencias/README.md, "Obsoleto / descartado (com motivo)")
- **Onda / ordem:** Onda 10 · depois de E002 · paralelizável com E183, E184, E186, E187
- **Objetivo de negócio:** não sobra acesso esquecido.
- **Tipo:** deleção com aprovação (branch ou conta) · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** D38 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):** detalhe reservado (regra 12); partir da linha do item em `itens.csv`.
- **Escopo — fazer:**
  1. Conferir se a conta citada em `docs/pendencias/README.md` existe e se já entrou alguma vez.
  2. Reconfirmar com o dono, excluir e atualizar a linha.
- **Escopo — NÃO fazer:** não excluir conta que já foi usada.
- **Arquivos/objetos esperados:** `docs/pendencias/README.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] Busca da conta no serviço de login → 0
  - [ ] Inventário atualizado: OBS-E-15 → resolvido (E185)
- **Evidência a anexar no fechamento:** aprovação, lista do que saiu e consulta de antes e depois.
- **Rollback:** recriar a conta pelo painel, sem o histórico antigo.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E186 — Confirmar o que o backup do Supabase cobre

- **Rastreio:** 273, 319 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 10 · depois de E002 · paralelizável com E183, E184, E185, E188
- **Objetivo de negócio:** o dono sabe quantos dias perde se algo for apagado.
- **Tipo:** documentação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D31 (seção 3) — não bloqueia: esta etapa pode ser feita antes da resposta
- **Contexto mínimo (da auditoria):** `docs/BACKUP_E_RESTORE.md` diz que o plano do backup nativo não é conhecido e que usuários e arquivos dependem dele.
- **Escopo — fazer:**
  1. Ler no painel plano, frequência, retenção e restauração por horário, e anotar com data.
  2. Registrar se usuários e arquivos entram.
- **Escopo — NÃO fazer:** não mudar de plano.
- **Arquivos/objetos esperados:** `docs/BACKUP_E_RESTORE.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] `docs/BACKUP_E_RESTORE.md` com plano, retenção e data da leitura
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Inventário atualizado: 319 → resolvido (E186)
- **Evidência a anexar no fechamento:** link da PR e saída dos comandos.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E187 — Ajustar a rotina de cópia própria conforme a decisão do dono

- **Rastreio:** 273 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 10 · depois de E186 · paralelizável com E183, E184, E185, E188
- **Objetivo de negócio:** a empresa consegue voltar ao ar com os próprios dados.
- **Tipo:** CI/workflow · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D31 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):** detalhe reservado (regra 12); partir da linha do item em `itens.csv`.
- **Escopo — fazer:**
  1. Obter com o dono a especificação da rotina; ela fica fora deste arquivo.
  2. Executar e rodar o ensaio de restauração.
- **Escopo — NÃO fazer:** não descrever a rotina em PR, commit ou neste plano.
- **Arquivos/objetos esperados:** `docs/BACKUP_E_RESTORE.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] Execução da rotina → sucesso
  - [ ] Ensaio de restauração → sucesso, com data em `docs/BACKUP_E_RESTORE.md`
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Inventário atualizado: 273 → resolvido (E187)
- **Evidência a anexar no fechamento:** link da PR, aprovação e id do run.
- **Rollback:** reverter a PR e regerar `docs/ci/README.md`.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E188 — Registrar as decisões de fonte única e de divisão com o portal

- **Rastreio:** 700, 318 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 10 · depois de E174 · paralelizável com E185, E186, E187, E189
- **Objetivo de negócio:** ninguém rediscute o que já foi decidido.
- **Tipo:** documentação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D15, D16 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **700:** Nenhuma das duas ADRs foi escrita. A do Supabase como fonte única já pode ser registrada, porque o Bitrix24 saiu. A regra 'v3 escreve, UAPI lê' já é a prática descrita para os agentes, falta virar decisão formal; os números 003 e 004 estão ocupados. [ls docs/adr = 001 a 006; grep -riE 'UAPI|fonte (da|de) verdade' docs/adr = 0; docs/agentes/lalamove-api.md…]
  - **318:** Uma das três decisões já caiu: com a saída do Bitrix24, o Supabase é a única fonte. Continuam sem resposta o ambiente de testes da Lalamove e a permanência da integração com o portal (UAPI), e nada disso está registrado em ADR. [docs/adr/ vai de 001 a 006; grep -riE 'UAPI|fonte (da|de) verdade' docs/adr = 0…]
- **Escopo — fazer:**
  1. ADR 007: Supabase é a fonte única, com as migrations que removeram o Bitrix24.
  2. ADR 008: a API oficial escreve e o portal só lê, conforme D15.
  3. Anotar a resposta sobre o ambiente de teste (D16).
- **Escopo — NÃO fazer:** não renumerar ADR existente.
- **Arquivos/objetos esperados:** `docs/adr/`; `docs/agentes/lalamove-api.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] `ls docs/adr` mostra 007 e 008 com Status Aceito e data
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Inventário atualizado: 700, 318 → resolvido (E188)
- **Evidência a anexar no fechamento:** link da PR e saída dos comandos.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E189 — Encerrar com motivo o que não compensa neste volume

- **Rastreio:** 717, 720, 721, 722, 344, 723 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 10 · sem dependência direta · paralelizável com E183, E184, E185, E188
- **Objetivo de negócio:** a lista de pendências para de carregar o que ninguém vai fazer.
- **Tipo:** documentação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D35 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **717:** Continua uma fila única. A função ganhou reserva de vagas por tipo (nenhum tipo monopoliza a rodada), o que atende ao volume atual. [get_next_jobs(p_limit, p_types) em 20261122120200_job_queue_system.sql:93 e reserva por tipo em…]
  - **720:** A decisão continua como 'Proposto', e a tabela está vazia em produção: não há o que particionar. [docs/adr/002-driver-locations-partitioning.md:3-4 'Proposto'; inventario/estado/banco.json (22/12):…]
  - **721:** Não há Redis e nada mostra necessidade: o banco tem 169 MB e o cache de mapas tem 23 linhas. [grep upstash|redis em src, supabase/functions e package.json não acha uso real…]
  - **722:** O banco atende uma empresa só; nada no código prevê separação por empresa. [grep tenant_id|organization_id em src, supabase/migrations e supabase/functions só acha contratos do kit de…]
  - **344:** É só decisão de custo; nada depende dela hoje. O banco tem cerca de 169 MB e 50 pedidos, longe de justificar o plano Team. [inventario/estado/banco.json (22/12): tamanho_bytes 169299091, lalamove_orders 50 linhas, max_connections 60.]
  - **723:** A documentação das funções internas já existe e é gerada automaticamente. Falta só decidir se algum terceiro vai integrar; hoje não há chave, limite nem contrato para isso. [docs/integracoes/openapi-edges.yaml e scripts/contratos/gerar-openapi.ts (commit 3b84c081, #1623…]
- **Escopo — fazer:**
  1. Registrar em cada documento a decisão, a data, a medida de 22/12 e o gatilho que faria reabrir.
  2. Se D35 aprovar algum, abrir projeto próprio.
- **Escopo — NÃO fazer:** não criar fila, cache, partição nem plano pago.
- **Arquivos/objetos esperados:** `docs/adr/002-driver-locations-partitioning.md`; `docs/JOB_QUEUE_SYSTEM.md`; `docs/CACHE_SYSTEM.md`; `docs/ARCHITECTURE.md`; `docs/BACKUP_E_RESTORE.md`; `docs/API_CONTRACTS.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] `grep -A1 "## Status" docs/adr/002-driver-locations-partitioning.md` → Adiado
  - [ ] Decisão com data em `docs/JOB_QUEUE_SYSTEM.md`, `docs/CACHE_SYSTEM.md`, `docs/ARCHITECTURE.md`, `docs/BACKUP_E_RESTORE.md` e `docs/API_CONTRACTS.md`
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Inventário atualizado: 717, 720, 721, 722, 344, 723 → resolvido (E189)
- **Evidência a anexar no fechamento:** link da PR e saída dos comandos.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E190 — Verificar a Onda 10 em produção

- **Rastreio:** 783, 197, 784 (`itens.csv` de 14/12) e os demais IDs da onda
- **Onda / ordem:** Onda 10 · depois de E177–E189 · sequencial
- **Objetivo de negócio:** provar que a limpeza não levou nada que fazia falta.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** fecha a onda: reúne E177–E189; os IDs acima são os de maior impacto.
- **Escopo — fazer:**
  1. Conferir 48 h de rotinas, fila e erros depois da última retirada.
- **Escopo — NÃO fazer:** não restaurar aqui: reabrir a etapa que falhou.
- **Arquivos/objetos esperados:** `supabase/migrations/`; `src/integrations/supabase/types/acesso.tables.ts`; `src/integrations/supabase/types/sistema.tables.ts`; `SECURITY_CHECKLIST.md`; `docs/agentes/lalamove-api.md`; `scripts/ci/check-repo-secrets.mjs`; `supabase/migrations/20261229000000_alerta_canal_zapp_substitui_bitrix.sql`; `supabase/migrations/20261231100000_zapp_grupos_colaboradores.sql`; `supabase/migrations/20261231200000_escalonamento_inclui_canal_zapp.sql`
- **Checklist de conclusão:**
  - [ ] 0 erro de relação ou função inexistente nos logs em 48 h
  - [ ] Todas as rotinas com sucesso
  - [ ] Tabela etapa × resultado × prova
  - [ ] Resultado registrado no plano + decisão de fluxo: seguir para E191 / fechar item / reabrir a etapa de origem
- **Evidência a anexar no fechamento:** saída das consultas e comandos, com data e hora.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).
