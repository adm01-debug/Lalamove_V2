# Onda 9: medir o uso das telas e fazer só o que o dono aprovar de novo

Leia antes as regras globais (seção 4) em [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md).

### E171 — Botão de opinião dentro do sistema: criar ou encerrar

- **Rastreio:** 671 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 9 · depois de E168 · paralelizável com E170, E172, E173, E174
- **Objetivo de negócio:** quem usa tem como dizer o que atrapalha, se alguém for ler.
- **Tipo:** banco (DDL/RLS/rotina) · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D26 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **671:** Não há tabela nem botão de opinião no sistema. [grep ui_feedback em supabase/migrations, src e scripts = 0.]
- **Escopo — fazer:**
  1. Com D26 = sim: tabela com gravação própria e leitura de gerente e administrador, e botão no cabeçalho com limite de texto.
  2. Com D26 = não: registrar o encerramento e seguir.
- **Escopo — NÃO fazer:** não criar sem alguém responsável por ler.
- **Arquivos/objetos esperados:** `supabase/migrations/` (arquivo novo); `src/components/layout/Header.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] PR aberta com o SQL e o caminho de volta, sem mergear
  - [ ] Estado anterior registrado (consulta; cópia em local privado se houver dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] Criado: enviar opinião gera 1 linha e a conta de leitura não lê a de outro
  - [ ] Encerrado: motivo registrado na matriz
  - [ ] Versão aplicada aparece em `supabase/migrations-ledger.txt`
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: primeiro comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: 671 → resolvido (E171)
- **Evidência a anexar no fechamento:** link da PR, aprovação, consultas de antes e depois e versão aplicada.
- **Rollback:** aplicar o SQL de volta da PR, com a mesma aprovação, e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E172 — Assistente de IA: contratar e ligar, ou remover o código

- **Rastreio:** 298 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 9 · depois de E009 · paralelizável com E170, E171, E173, E174
- **Objetivo de negócio:** não fica função paga pela metade.
- **Tipo:** edge function · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D18 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **298:** O assistente de rotas aparece e sempre dá erro por falta da chave de IA. Desde 18/12 há um segundo lugar com o mesmo problema: a análise de IA dentro do detalhe do pedido. A flag que esconderia os dois está ligada e não tem tela para desligar. [supabase/functions/route-analyzer/index.ts:36-41 e :191-196 (gateway da Lovable)…]
- **Escopo — fazer:**
  1. Com D18 = quer: tornar endereço, modelo e chave configuráveis, cadastrar, testar e religar a flag.
  2. Com D18 = não quer: remover a edge, os dois componentes e a flag.
- **Escopo — NÃO fazer:** não ligar sem teto de gasto.
- **Arquivos/objetos esperados:** `supabase/functions/route-analyzer/index.ts`; `src/components/dashboard/AIRouteChatbot.tsx`; `src/components/orders/orderDetail/OrderAiAnalysisBox.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] Ligado: `analyze-order` → 200 com texto
  - [ ] Removido: `git grep -n "route-analyzer" src supabase` → 0
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Run de "Deploy Edge Functions" verde (id registrado)
  - [ ] Em produção: primeiro comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: 298 → resolvido (E172)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o deploy das funções publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E173 — Várias entregas numa corrida: registrar a decisão e ajustar a tela

- **Rastreio:** OBS-N-05 (docs/ANALISE_EXAUSTIVA_E_PLANO_INTEGRACAO_2026-11-21.md:534)
- **Onda / ordem:** Onda 9 · depois de E156 · paralelizável com E171, E172, E174, E175
- **Objetivo de negócio:** a tela de otimização para de sugerir o que o sistema não faz.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D37 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **OBS-N-05:** A API da Lalamove aceita várias paradas por corrida e a edge já repassa a lista, mas o formulário sempre manda duas. O plano pedia decidir entre consolidar entregas numa corrida só ou descartar a ideia, e a decisão nunca foi registrada; a tela de… [src/components/orders/newOrder/useOrderSubmission.ts:107-110 (duas paradas fixas) e :250-255 (um…]
- **Escopo — fazer:**
  1. Escrever o ADR com a decisão.
  2. Com D37 = não: tirar da tela de otimização a menção ao envio.
  3. Com D37 = sim: abrir projeto próprio com formulário, cotação, paradas e telas.
- **Escopo — NÃO fazer:** não implementar várias entregas nesta etapa.
- **Arquivos/objetos esperados:** `src/pages/map-tools/OptimizationTab.tsx`; `docs/adr/`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] ADR com status Aceito e data
  - [ ] `npx vitest run src/pages` → verde
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: com D37 = não, a aba de otimização não fala mais em enviar a corrida (captura ou log)
  - [ ] Inventário atualizado: OBS-N-05 → resolvido (E173)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E174 — Provar o que o portal da Lalamove só faz dentro do navegador e decidir a cotação dupla

- **Rastreio:** 183, 696 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 9 · depois de E055 · paralelizável com E171, E172, E173, E175
- **Objetivo de negócio:** o dono decide com prova se vale automatizar o portal.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** D15 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **183:** A prova de quais métodos do portal da Lalamove só funcionam dentro do navegador nunca foi feita. Depende de login real na máquina onde roda o coletor. [price_calculate só aparece em docs/ANALISE_EXAUSTIVA_E_PLANO_INTEGRACAO_2026-11-21.md:218, 592, 604…]
  - **696:** Nada foi feito: o operador não vê a cotação do portal ao lado da oficial. O método é bloqueado fora do navegador, então depende da prova do item 183 e do coletor vivo, e o preço chegaria com atraso. [grep price_calculate em src, supabase/functions e scripts = 0…]
- **Escopo — fazer:**
  1. Com D15 = manter: modo só de leitura no coletor que chama cada método e registra o código.
  2. Com D15 = encerrar: registrar o descarte dos dois itens.
- **Escopo — NÃO fazer:** não criar nem cancelar pedido pelo portal.
- **Arquivos/objetos esperados:** `scripts/uapi-collector/collect.mjs`; `docs/LALAMOVE_API_V3.md`
- **Checklist de conclusão:**
  - [ ] Tabela método × código em `docs/LALAMOVE_API_V3.md` com 3 ou mais métodos, ou descarte com data
  - [ ] Resultado registrado no plano + decisão de fluxo: seguir para E175 / fechar item / reabrir a etapa de origem
  - [ ] Inventário atualizado: 183, 696 → resolvido (E174)
- **Evidência a anexar no fechamento:** saída das consultas e comandos, com data e hora.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E175 — Levar as regras do negócio ao dono e classificar as diferenças com o banco

- **Rastreio:** 327 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 9 · depois de E096 · paralelizável com E171, E172, E173, E174
- **Objetivo de negócio:** as regras saem do código, passam a ser do dono, e fica claro o que é erro.
- **Tipo:** documentação · **Risco:** R0 · **Esforço:** G · **Aprovação humana:** não
- **Decisão pendente:** D34 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **327:** Nenhuma regra de negócio foi escrita à mão. O gerador, na última rodada de 23/12, aponta 32 lacunas e 186 inconsistências (eram 35 e 95 em 05/12). [docs/contexto/regras/manual/ só tem README.md e TEMPLATE-regras-de-negocio.md; branch origin/contexto…]
- **Escopo — fazer:**
  1. Agrupar as 32 lacunas em até 10 perguntas com resposta sugerida a partir do código.
  2. Gravar as respostas em `docs/contexto/regras/manual/`.
  3. Marcar cada uma como falso positivo, corrigir código ou corrigir banco.
  4. Levar as que pedem correção para "Achados fora de escopo", com arquivo.
- **Escopo — NÃO fazer:** não mudar código nem banco; não corrigir nesta etapa.
- **Arquivos/objetos esperados:** `docs/contexto/regras/manual/README.md`; `docs/agentes/regras-dominio.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Documento com até 10 respostas datadas
  - [ ] Próxima geração do manifesto → menos de 32 lacunas
  - [ ] 186 linhas classificadas (ou o total da geração mais recente)
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Inventário atualizado: 327 → resolvido (E175)
- **Evidência a anexar no fechamento:** link da PR e saída dos comandos.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E176 — Verificar a Onda 9

- **Rastreio:** 669, 330, 327 (`itens.csv` de 14/12) e os demais IDs da onda
- **Onda / ordem:** Onda 9 · depois de E165–E175 · sequencial
- **Objetivo de negócio:** provar que a medição é fiel e que nada foi ligado sem aprovação.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** fecha a onda: reúne E165–E175; os IDs acima são os de maior impacto.
- **Escopo — fazer:**
  1. Navegar por um roteiro fixo de 10 passos e comparar com o que o painel registrou.
  2. Conferir as flags contra as decisões.
- **Escopo — NÃO fazer:** não corrigir aqui o que falhar.
- **Arquivos/objetos esperados:** `src/pages/AdminTelemetriaPage.tsx`; `src/components/admin/telemetry/NavegacaoTelemetria.tsx` ⚠ confirmar; `src/lib/experiment.ts` ⚠ confirmar; `src/hooks/ExperimentsProvider.tsx` ⚠ confirmar; `src/lib/flags.ts` ⚠ confirmar; `docs/contexto/regras/manual/regras.md` ⚠ confirmar; `docs/agentes/regras-dominio.md`
- **Checklist de conclusão:**
  - [ ] 10 passos → 10 registros
  - [ ] `SELECT name,is_enabled FROM feature_flags` confere com as decisões
  - [ ] Tabela etapa × resultado × prova
  - [ ] Resultado registrado no plano + decisão de fluxo: seguir para E177 / fechar item / reabrir a etapa de origem
- **Evidência a anexar no fechamento:** saída das consultas e comandos, com data e hora.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).
