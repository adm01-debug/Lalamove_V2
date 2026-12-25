# Onda 8: o primeiro pedido real acontece acompanhado e o uso cresce em passos medidos

Leia antes as regras globais (seção 4) em [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md).

### E155 — Montar a lista de conferência do primeiro pedido real

- **Rastreio:** 294 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 8 · depois de E062, E095 · sequencial
- **Objetivo de negócio:** o primeiro pedido pago não é um tiro no escuro.
- **Tipo:** documentação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D08 (seção 3) — não bloqueia: esta etapa pode ser feita antes da resposta
- **Contexto mínimo (da auditoria):**
  - **294:** O primeiro pedido real acompanhado ao vivo ainda não aconteceu; é o mesmo evento do item 280, com a exigência extra do APROVADO do dono. Desde 14/12 entraram proteções que faltavam: recotação, aviso de saldo, cancelamento após coleta recusado e… [docs/MAPBOX.md:208 (base só com os 50 pedidos de teste em 19/12)…]
- **Escopo — fazer:**
  1. Uma página com saldo, endereço de eventos registrado, autoteste 200, alerta com destino, pessoa de plantão e como cancelar.
- **Escopo — NÃO fazer:** não fazer pedido nesta etapa.
- **Arquivos/objetos esperados:** `docs/RUNBOOK_LALAMOVE.md`; `docs/qa/ACEITE_PEDIDO_REAL.md` (novo)
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Todos os itens da lista com estado e hora
  - [ ] Pergunta D08 enviada ao dono com o teto de custo sugerido, com data
  - [ ] PR mergeada na `main` com checks verdes
- **Evidência a anexar no fechamento:** link da PR e saída dos comandos.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E156 — Fazer e acompanhar o primeiro pedido real

- **Rastreio:** 280, 282, 294, 516, 265 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 8 · depois de E148, E155 · sequencial
- **Objetivo de negócio:** fica provado que cotar, pedir, rastrear, avisar e encerrar funciona.
- **Tipo:** configuração/segredo/painel · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D08 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **280:** Nunca houve pedido real pelo sistema novo: os 50 pedidos da base são de teste. Rota, ETA, avisos e comprovante só foram provados com simulação. [docs/MAPBOX.md:208 (19/12): lalamove_orders com 50 linhas e lalamove_stops vazia…]
  - **282:** Mesmo caso do item 280, visto pelo lado Mapbox: falta um pedido real com todas as funções no Mapbox e o uso registrado dentro da cota grátis. A configuração já está toda em Mapbox desde pelo menos 19/12. [docs/planos/PLANO_MAPBOX_100_ETAPAS.md etapa 93 ainda desmarcada…]
  - **294:** O primeiro pedido real acompanhado ao vivo ainda não aconteceu; é o mesmo evento do item 280, com a exigência extra do APROVADO do dono. Desde 14/12 entraram proteções que faltavam: recotação, aviso de saldo, cancelamento após coleta recusado e… [docs/MAPBOX.md:208 (base só com os 50 pedidos de teste em 19/12)…]
  - **516:** Telefones de motorista estão todos válidos (20 de 20) e o pedido passou a gravar o telefone. Falta ver um pedido novo real: não houve nenhum desde 28/08. [docs/auditorias/INVENTARIO_TELEFONES_MOTORISTA_2026-12-19.md; lalamove-webhook/index.ts:732 grava…]
  - **265:** O teste real de 'motorista chegando' depende de canal cadastrado, de pedido real e da correção do envio a telefone de motorista pela porta única. [send-notification/index.ts:1502-1514 envia pelo Zapp; com a porta configurada…]
- **Escopo — fazer:**
  1. Corrida curta, com contato interno no destino, acompanhada ao vivo.
  2. Registrar paradas, rota, previsão, avisos, comprovante e encerramento.
  3. Conferir provedor da rota, consumo de mapa do dia e telefone do motorista gravado (só a contagem).
- **Escopo — NÃO fazer:** não publicar nome, telefone, placa ou endereço.
- **Arquivos/objetos esperados:** `docs/qa/ACEITE_PEDIDO_REAL.md` (novo); `docs/planos/PLANO_MAPBOX_100_ETAPAS.md`; `docs/planos/PLANO_GOOGLE_MAPS_100_ETAPAS.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] `lalamove_stops` do pedido → 2 linhas com coordenada
  - [ ] `lalamove_orders.status` → COMPLETED e 3 ou mais eventos processados
  - [ ] Avisos "aproximando" e "chegou" recebidos
  - [ ] `SELECT route_provider, eta_provider FROM active_tracking` do pedido → mapbox
  - [ ] 0 pedido com motorista e sem telefone gravado
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Inventário atualizado: 280, 282, 294, 516, 265 → resolvido (E156)
- **Evidência a anexar no fechamento:** aprovação, estado antes e depois (sem valor de segredo) e prova do comportamento.
- **Rollback:** voltar ao estado anterior registrado.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E157 — Provar o plano B do mapa: troca manual e troca automática pela cota

- **Rastreio:** 154, 515, 687 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 8 · depois de E084, E156 · paralelizável com E159, E160, E161, E162
- **Objetivo de negócio:** o plano B é provado antes de ser necessário.
- **Tipo:** configuração/segredo/painel · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D08, D13 (seção 3) — bloqueia só os passos marcados com "espera"; o resto pode ser feito já
- **Contexto mínimo (da auditoria):**
  - **154:** Falta rodar os passos 2, 3 e 7 do drill com usuário real (gerente e admin) e fazer uma troca real Mapbox->Google e volta com entrega ativa. Desligar e religar a função de rota já foi provado em produção em 22/11. [docs/MAPBOX.md seção 'Drill de troca' (estado de 19/12, commit 19c5b655): passos 1 e 4-6 executados; 2…]
  - **515:** A troca de todas as funções para o Google com pedido ativo nunca foi feita. O caminho está pronto, com duas exceções: o encaixe na via (snap) só existe no Mapbox e o mapa visual do Google depende da chave de navegador. [docs/planos/PLANO_MAPBOX_100_ETAPAS.md:562 (etapa 94 sem resultado)…]
  - **687:** O modo automático está programado e testado, mas nunca foi ligado em produção nem houve registro de troca por cota. Só o banco diz se alguma função está em 'auto'; em 19/12 todas estavam em Mapbox fixo. [supabase/functions/geo-gateway/resolver.ts (ramo 'auto') e resolver.test.ts:39…]
- **Escopo — fazer:**
  1. Como gerente, confirmar que a troca é negada; como administrador, trocar as seis funções (espera D08).
  2. Acompanhar rota e previsão de uma entrega e voltar para o Mapbox (espera D08).
  3. Registrar que o encaixe na via segue no Mapbox (espera D08).
  4. Pôr "endereço a partir do ponto" em automático (espera D13).
  5. Reduzir por minutos a cota na tabela de preços, chamar, conferir e restaurar (espera D13).
- **Escopo — NÃO fazer:** não deixar no Google ao fim; não deixar a cota alterada.
- **Arquivos/objetos esperados:** `docs/MAPBOX.md`; `docs/planos/PLANO_MAPBOX_100_ETAPAS.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] Tabela do ensaio em `docs/MAPBOX.md` sem "NÃO VERIFICADO"
  - [ ] `audit_log` com 2 ou mais trocas no dia
  - [ ] `geo_usage` do dia com linhas google em busca, endereço, rota e imagem
  - [ ] Duas chamadas mostram `X-Geo-Provider` mudando de mapbox para google
  - [ ] `geo_price_list` igual ao valor anterior
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Inventário atualizado: 154, 515, 687 → resolvido (E157)
- **Evidência a anexar no fechamento:** aprovação, estado antes e depois (sem valor de segredo) e prova do comportamento.
- **Rollback:** voltar ao estado anterior registrado.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E158 — Medir a busca de endereço com endereços reais nos dois provedores

- **Rastreio:** 95 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 8 · depois de E082, E156 · paralelizável com E159, E160, E161, E162
- **Objetivo de negócio:** a escolha do buscador passa a ter número.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** D14 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **95:** A confirmação visual no mapa já existe na coleta e na entrega do novo pedido, então o risco de gravar coordenada de outra cidade sem ver caiu. Falta a decisão M1 (Mapbox ou Google na busca de endereço), com a cobertura ainda reprovada em 60%, e a… [src/components/orders/newOrder/ConfirmacaoNoMapa.tsx usada em SenderSection.tsx:136 e…]
- **Escopo — fazer:**
  1. Montar amostra de endereços da operação sem nome nem telefone, fora do repositório se houver pessoa física.
  2. Medir Mapbox e Google no mesmo conjunto, com os 6 casos de cidade errada.
  3. Registrar os dois percentuais e o custo estimado e pedir a resposta de D14.
- **Escopo — NÃO fazer:** não trocar o provedor nesta etapa.
- **Arquivos/objetos esperados:** `scripts/geo/searchbox-coverage.ts`; `docs/MAPBOX.md`
- **Checklist de conclusão:**
  - [ ] `scripts/geo/searchbox-coverage.ts` imprime o percentual dos dois
  - [ ] `docs/MAPBOX.md` com a linha "M1: decidido em <data>"
  - [ ] Resultado registrado no plano + decisão de fluxo: seguir para E159 / fechar item / reabrir a etapa de origem
  - [ ] Inventário atualizado: 95 → resolvido (E158)
- **Evidência a anexar no fechamento:** saída das consultas e comandos, com data e hora.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E159 — Rodar uma semana em modo de ensaio, sem enviar ao motorista

- **Rastreio:** 174 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 8 · depois de E150, E156 · paralelizável com E157, E158, E163
- **Objetivo de negócio:** dá para ver o que seria enviado antes de enviar.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** D09 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **174:** Modo sombra e liga/desliga por evento prontos; falta operar uma semana com pedidos reais em sombra e conferir o registro. [supabase/functions/_shared/messaging/dispatch.ts (action 'shadow')…]
- **Escopo — fazer:**
  1. Deixar o modo sombra ligado por 7 dias com pedidos reais.
  2. Comparar eventos dos pedidos com as linhas `modo_sombra`.
- **Escopo — NÃO fazer:** não desligar a sombra nesta etapa.
- **Arquivos/objetos esperados:** `docs/planos/PLANO_MENSAGERIA_MOTORISTAS_ZAPP_SMS_150_ETAPAS.md`
- **Checklist de conclusão:**
  - [ ] 100% dos eventos esperados com linha de sombra
  - [ ] Relatório anexado à etapa 145
  - [ ] Resultado registrado no plano + decisão de fluxo: seguir para E160 / fechar item / reabrir a etapa de origem
  - [ ] Inventário atualizado: 174 → resolvido (E159)
- **Evidência a anexar no fechamento:** saída das consultas e comandos, com data e hora.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E160 — Rodar o piloto com um número interno fazendo papel de motorista

- **Rastreio:** 289 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 8 · depois de E154, E159 · paralelizável com E157, E158, E163
- **Objetivo de negócio:** os erros aparecem dentro de casa.
- **Tipo:** configuração/segredo/painel · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D09 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **289:** O piloto com número interno não começou; depende das credenciais e do envio a telefone funcionar. [docs/planos/PLANO_MENSAGERIA_MOTORISTAS_ZAPP_SMS_150_ETAPAS.md:975-979 etapa 147 aberta…]
- **Escopo — fazer:**
  1. Cadastrar um motorista de teste com número interno.
  2. Percorrer atribuído, coletado, cancelado e concluído e responder no aparelho.
- **Escopo — NÃO fazer:** não incluir motorista real.
- **Arquivos/objetos esperados:** `docs/planos/PLANO_MENSAGERIA_MOTORISTAS_ZAPP_SMS_150_ETAPAS.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] M1, M5, M8 e M12 em `sent` ou `delivered`
  - [ ] 1 ou mais respostas ligadas ao pedido
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Inventário atualizado: 289 → resolvido (E160)
- **Evidência a anexar no fechamento:** aprovação, estado antes e depois (sem valor de segredo) e prova do comportamento.
- **Rollback:** voltar ao estado anterior registrado.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E161 — Ligar três avisos para motoristas reais por uma semana

- **Rastreio:** 286, 310, 290 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 8 · depois de E149, E160 · paralelizável com E157, E158, E163
- **Objetivo de negócio:** o motorista recebe o que precisa: atribuição, pós-coleta e cancelamento.
- **Tipo:** configuração/segredo/painel · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D09 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **286:** O disparo do resumo ao atribuir motorista está pronto e em modo sombra. Falta credencial, sair da sombra e, se a porta única estiver configurada, o envio ao telefone do motorista é recusado e nem o SMS entra. [lalamove-webhook/index.ts:788 notifyDriverEvent('DRIVER_ASSIGNED') e M3 em :794…]
  - **310:** O aviso pós-coleta está pronto; depende dos mesmos pré-requisitos do resumo de atribuição. [lalamove-webhook/index.ts:505 notifyDriverEvent('ORDER_PICKED_UP')…]
  - **290:** A semana com motoristas reais não começou. [docs/planos/PLANO_MENSAGERIA_MOTORISTAS_ZAPP_SMS_150_ETAPAS.md:981-983 etapa 148 aberta…]
- **Escopo — fazer:**
  1. Desligar a sombra e deixar só os três eventos ligados.
  2. No primeiro pedido, conferir endereço, recebedor e horário no texto.
  3. Após 7 dias, extrair a aba Métricas.
- **Escopo — NÃO fazer:** não ligar os outros avisos.
- **Arquivos/objetos esperados:** `docs/planos/PLANO_MENSAGERIA_MOTORISTAS_ZAPP_SMS_150_ETAPAS.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] `SELECT event,status FROM notification_messages` do primeiro pedido → atribuição e pós-coleta em `sent`
  - [ ] Relatório de 7 dias bate com a aba Métricas
  - [ ] Falha abaixo de 20%
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Inventário atualizado: 286, 310, 290 → resolvido (E161)
- **Evidência a anexar no fechamento:** aprovação, estado antes e depois (sem valor de segredo) e prova do comportamento.
- **Rollback:** voltar ao estado anterior registrado.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E162 — Ligar os demais avisos em duas ondas de sete dias

- **Rastreio:** 548 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 8 · depois de E161 · paralelizável com E157, E158, E163
- **Objetivo de negócio:** a cobertura cresce sem susto.
- **Tipo:** configuração/segredo/painel · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D09 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **548:** Ligar os demais avisos em duas ondas depende do piloto; a tela de rotas e a de métricas já existem. [docs/planos/PLANO_MENSAGERIA_MOTORISTAS_ZAPP_SMS_150_ETAPAS.md:987 aberta…]
- **Escopo — fazer:**
  1. Onda 1: M2, M3, M4 e M7. Onda 2, após 7 dias estáveis: M6, M9, M10, M11 e M12.
- **Escopo — NÃO fazer:** não juntar as duas ondas.
- **Arquivos/objetos esperados:** `docs/planos/PLANO_MENSAGERIA_MOTORISTAS_ZAPP_SMS_150_ETAPAS.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] `SELECT event,is_enabled FROM notification_routes WHERE role='driver'` conforme a onda
  - [ ] Falha abaixo de 20% por 7 dias em cada onda
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Inventário atualizado: 548 → resolvido (E162)
- **Evidência a anexar no fechamento:** aprovação, estado antes e depois (sem valor de segredo) e prova do comportamento.
- **Rollback:** voltar ao estado anterior registrado.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E163 — Conferir o custo dos mapas com as faturas

- **Rastreio:** 338, 337, 339 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 8 · depois de E078, E082, E156 · paralelizável com E159, E160, E161, E162
- **Objetivo de negócio:** o dono sabe quanto cada pedido custa em mapa.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D12, D13 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **338:** Não existe roteiro nem tabela de conferência com a fatura Mapbox. O item 74 do plano segue desmarcado e já há uso para comparar: 657 sessões de busca em 18 e 19/12. [grep -ci reconcilia docs/MAPBOX.md = 0; docs/planos/PLANO_MAPBOX_100_ETAPAS.md etapa 74 '[ ]'…]
  - **337:** O roteiro de conferência mensal está escrito, mas nenhuma conferência foi registrada. Também não há volume: até 19/12 só 7 chamadas ao Google, todas na cota grátis. [docs/GOOGLE_MAPS.md seção 6 (passo a passo, sem tabela de resultado)…]
  - **339:** Há uma medição de 30 dias até 22/11 (113 chamadas, US$ 0), mas sem pedido real e sem a fatura ao lado. Falta repetir 30 dias depois do primeiro pedido real, com os dois provedores. [docs/MAPBOX.md seção 'Custo real × estimativa (30 dias até 2026-11-22)'…]
- **Escopo — fazer:**
  1. Criar em `docs/MAPBOX.md` e `docs/GOOGLE_MAPS.md` a tabela mês × medido × fatura × diferença.
  2. Preencher dezembro com os números que o dono exportar.
  3. Trinta dias depois do primeiro pedido real, repetir a medição e atualizar a projeção.
- **Escopo — NÃO fazer:** não corrigir a tabela de preços sem diferença maior que 5%.
- **Arquivos/objetos esperados:** `docs/MAPBOX.md`; `docs/GOOGLE_MAPS.md`; `docs/RUNBOOK_MAPBOX.md`
- **Checklist de conclusão:**
  - [ ] Linha 2026-12 preenchida nas duas tabelas
  - [ ] Medição de 30 dias com pedido real e coluna de fatura
  - [ ] Resultado registrado no plano + decisão de fluxo: seguir para E164 / fechar item / reabrir a etapa de origem
  - [ ] Inventário atualizado: 338, 337, 339 → resolvido (E163)
- **Evidência a anexar no fechamento:** saída das consultas e comandos, com data e hora.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E164 — Revisar os 30 dias de operação e fechar o plano de mensagens

- **Rastreio:** 695, 280, 290 (`itens.csv` de 14/12) e os demais IDs da onda
- **Onda / ordem:** Onda 8 · depois de E155–E163 · sequencial
- **Objetivo de negócio:** o que não funcionou vira lista curta, não surpresa.
- **Tipo:** verificação (somente leitura) · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D09 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):** fecha a onda: reúne E155–E163; os IDs acima são os de maior impacto.
- **Escopo — fazer:**
  1. Trinta dias após a segunda onda, comparar entregues, lidos, falhas e custo.
  2. Levar o que sobrar para `docs/agentes/pendencias-dono.md` e fechar o cabeçalho do plano de mensageria.
- **Escopo — NÃO fazer:** não abrir função nova.
- **Arquivos/objetos esperados:** `docs/planos/PLANO_MENSAGERIA_MOTORISTAS_ZAPP_SMS_150_ETAPAS.md`; `docs/agentes/pendencias-dono.md`
- **Checklist de conclusão:**
  - [ ] Relatório com os quatro números de 30 dias
  - [ ] Cabeçalho do plano marcado como concluído, com data
  - [ ] Resultado registrado no plano + decisão de fluxo: seguir para E165 / fechar item / reabrir a etapa de origem
  - [ ] Inventário atualizado: 695 → resolvido (E164)
- **Evidência a anexar no fechamento:** saída das consultas e comandos, com data e hora.
- **Rollback:** não se aplica (somente leitura).
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).
