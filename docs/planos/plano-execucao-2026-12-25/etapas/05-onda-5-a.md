# Onda 5: chaves, mapas e um ambiente de teste separado, que destravam o resto

Leia antes as regras globais (seção 4) em [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md).

### E078 — Registrar plano, cartão, limites e avisos da conta Mapbox

- **Rastreio:** 150, 307 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 5 · sem dependência direta · paralelizável com E082, E083, E085, E086
- **Objetivo de negócio:** o mapa não para nem cobra de surpresa.
- **Tipo:** configuração/segredo/painel · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** D12 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **150:** Plano, cartão, limite e lista de tokens da conta Mapbox continuam sem registro. Já se sabe o nome da conta, que existe um token de servidor válido e quais secrets faltam no Supabase. [docs/MAPBOX.md seção 'Conta': plano/cartão/limite 'NÃO VERIFICADO'…]
  - **307:** O aviso de uso do painel Mapbox segue sem registro. Ficou mais relevante: em 18 e 19/12 houve 657 buscas de endereço em dois dias, contra 2.500 grátis por mês. [docs/MAPBOX.md:170 (412 em 18/12 e 245 em 19/12) e tabela 'Custo estimado' (2.500 grátis)…]
- **Escopo — fazer:**
  1. O dono informa plano, cartão, limite e a lista de chaves (nome, tipo e escopo; nunca o valor).
  2. Ligar no painel o aviso de uso em 80%.
  3. Preencher a seção Conta de `docs/MAPBOX.md`.
- **Escopo — NÃO fazer:** não registrar valor de chave.
- **Arquivos/objetos esperados:** `docs/MAPBOX.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] Seção Conta de `docs/MAPBOX.md` sem "NÃO VERIFICADO"
  - [ ] Linha "Alerta de uso: ligado em <data>" presente
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Inventário atualizado: 150, 307 → resolvido (E078)
- **Evidência a anexar no fechamento:** aprovação, estado antes e depois (sem valor de segredo) e prova do comportamento.
- **Rollback:** voltar ao estado anterior registrado.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E079 — Cadastrar no servidor a chave própria do Mapbox

- **Rastreio:** 272, 281 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 5 · depois de E003, E078 · paralelizável com E082, E083, E085, E086
- **Objetivo de negócio:** o servidor deixa de depender da chave pública do navegador.
- **Tipo:** configuração/segredo/painel · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** D12 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **272:** O token de servidor já existe e funciona (testado em 19/12), mas não está cadastrado no Supabase; o servidor segue usando o token público. Falta conferir se ele tem só permissões de leitura e criar o de rotação, se a rotação automática for mantida. [docs/MAPBOX.md, tabela 'Tokens do plano' (19/12): sk. existe, MAPBOX_SERVER_TOKEN ausente…]
  - **281:** Os três secrets do Mapbox continuam ausentes no Supabase. O que mais importa é MAPBOX_SERVER_TOKEN; a busca de endereço não está parada, ela funciona pelo token público. Os outros dois só servem para a rotação automática. [docs/MAPBOX.md seções 'Conta' e 'Secrets' (19/12): SERVER_TOKEN, TOKENS_API_TOKEN e USERNAME ausentes…]
- **Escopo — fazer:**
  1. Conferir no painel que a chave de servidor só tem leitura; se tiver escrita, criar outra mínima.
  2. Cadastrar `MAPBOX_SERVER_TOKEN` nos secrets.
  3. Atualizar as tabelas de `docs/MAPBOX.md` e `docs/GEO_PENDENCIAS.md`.
- **Escopo — NÃO fazer:** não cadastrar as outras duas variáveis antes de D12 definir a troca automática.
- **Arquivos/objetos esperados:** `docs/MAPBOX.md`; `docs/GEO_PENDENCIAS.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] Lista de secrets mostra `MAPBOX_SERVER_TOKEN`
  - [ ] Chamada de rota ao `geo-gateway` → 200 com `X-Geo-Provider: mapbox`
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Inventário atualizado: 272, 281 → resolvido (E079)
- **Evidência a anexar no fechamento:** aprovação, estado antes e depois (sem valor de segredo) e prova do comportamento.
- **Rollback:** voltar ao estado anterior registrado.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E080 — Restringir a chave pública do mapa aos domínios da empresa

- **Rastreio:** 271 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 5 · depois de E079 · paralelizável com E081, E082, E083, E085
- **Objetivo de negócio:** ninguém usa a nossa cota em outro site.
- **Tipo:** configuração/segredo/painel · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** D12 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **271:** O código já recusa entregar ao navegador um token que não seja público. Falta restringir o token público aos domínios do sistema no painel Mapbox, e isso só pode ser feito DEPOIS de cadastrar o token de servidor, porque hoje o servidor usa esse… [supabase/functions/get-mapbox-token/token-guard.ts e index.ts (checkPublicMapboxToken)…]
- **Escopo — fazer:**
  1. Criar chave pública nova com os domínios de `docs/MAPBOX.md`.
  2. Trocar `MAPBOX_ACCESS_TOKEN`, conferir mapa e busca e só então apagar a antiga.
- **Escopo — NÃO fazer:** não restringir antes de E079: o servidor ainda usaria a mesma chave.
- **Arquivos/objetos esperados:** `docs/MAPBOX.md`; `docs/GEO_PENDENCIAS.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] Estilo do mapa com `Referer` de outro domínio → 403
  - [ ] Em produção, mapa e busca de endereço respondem
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Inventário atualizado: 271 → resolvido (E080)
- **Evidência a anexar no fechamento:** aprovação, estado antes e depois (sem valor de segredo) e prova do comportamento.
- **Rollback:** voltar ao estado anterior registrado.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E081 — Fechar a troca da chave do mapa: automática ou manual

- **Rastreio:** 113, 302 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 5 · depois de E007, E079 · paralelizável com E080, E082, E083, E085
- **Objetivo de negócio:** trocar a chave leva minutos e não deixa chave solta.
- **Tipo:** edge function · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** D12 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **113:** A rotação continua devolvendo o token secreto para o navegador do admin e não grava nada no servidor. Pior: a tela afirma que o token foi 'gravado como secret' e descarta o valor, então quem usar o botão cunha uma chave que ninguém guarda. [supabase/functions/geo-admin/index.ts:197 (new_token no corpo) e :205-212 (next_steps manda rodar supabase…]
  - **302:** O botão existe, mas não completa a rotação: além dos dois secrets ausentes, o token novo volta para a tela e é descartado, com mensagem de sucesso falsa. Rodar hoje, com os secrets, criaria uma chave solta na conta. [src/pages/MapsSettingsPage.tsx:434 ('Token rotacionado e gravado como secret') contra…]
- **Escopo — fazer:**
  1. Manual: retirar o botão da tela e deixar o passo a passo em `docs/RUNBOOK_MAPBOX.md`.
  2. Automática: a edge grava o secret e deixa de devolver a chave ao navegador; rodar simulação, troca e revogação.
- **Escopo — NÃO fazer:** não devolver chave ao navegador em nenhum caso.
- **Arquivos/objetos esperados:** `supabase/functions/geo-admin/index.ts`; `src/pages/MapsSettingsPage.tsx`; `docs/RUNBOOK_MAPBOX.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] Manual: `grep -c "Cunhar novo token" src/pages/MapsSettingsPage.tsx` → 0
  - [ ] Automática: `audit_log` mostra troca e revogação e o mapa responde 200
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Run de "Deploy Edge Functions" verde (id registrado)
  - [ ] Em produção: primeiro comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: 113, 302 → resolvido (E081)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o deploy das funções publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E082 — Conferir projeto, avisos de gasto, tetos e restrições no Google Cloud

- **Rastreio:** 331, 335, 332, 334 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 5 · sem dependência direta · paralelizável com E079, E080, E081, E085
- **Objetivo de negócio:** um erro ou uma chave vazada não vira conta alta no Google.
- **Tipo:** configuração/segredo/painel · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D13 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **331:** Falta confirmar o identificador do projeto Google Cloud e se os alertas de gasto de US$ 50 e US$ 100 estão ligados. O projeto existe na prática, porque a chave de servidor está cadastrada e já respondeu. [docs/GOOGLE_MAPS.md:16 ('project_id a confirmar') e :18 (alertas previstos)…]
  - **335:** Os tetos diários por API seguem só no documento. O freio interno de US$ 50 por mês existe no sistema, mas não protege contra uso da chave fora dele. [docs/GOOGLE_MAPS.md seção 4 (tabela de tetos); geo_budget com hard_stop em US$ 50 para o Mapbox…]
  - **332:** Falta conferir no console que só as 5 APIs usadas estão ligadas. O repo declara Roads e Address Validation desligadas, e o código da validação de endereço foi removido, então nenhuma das duas é necessária. [docs/GOOGLE_MAPS.md seção 2 (tabela de APIs; Address Validation removida do gateway no item 755…]
  - **334:** A chave de servidor está cadastrada e funciona; falta conferir se ela só pode ser usada nas 4 APIs previstas. Sem isso, um vazamento daria acesso a qualquer API paga do projeto. [docs/GEO_PENDENCIAS.md, Provedores (chave presente em 16/12); docs/GOOGLE_MAPS.md seção 3 (restrição…]
- **Escopo — fazer:**
  1. Registrar o identificador do projeto.
  2. Criar o orçamento com avisos em US$ 50 e US$ 100.
  3. Aplicar as seis cotas da seção 4 de `docs/GOOGLE_MAPS.md`.
  4. Desligar as APIs fora da lista da seção 2.
  5. Restringir a chave às quatro APIs do servidor.
  6. Testar endereço, rota e imagem pelo gateway.
- **Escopo — NÃO fazer:** não ligar API nova; não trocar a chave.
- **Arquivos/objetos esperados:** `docs/GOOGLE_MAPS.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] `grep -c "a confirmar no console" docs/GOOGLE_MAPS.md` → 0
  - [ ] Página de cotas mostra os seis valores (captura)
  - [ ] `gcloud services list --enabled` filtrado por `roads|addressvalidation` → vazio
  - [ ] `geo-gateway` com provedor google em geocode, route e static → 200
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Inventário atualizado: 331, 335, 332, 334 → resolvido (E082)
- **Evidência a anexar no fechamento:** aprovação, estado antes e depois (sem valor de segredo) e prova do comportamento.
- **Rollback:** voltar ao estado anterior registrado.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E083 — Mapa visual do Google: configurar a chave ou registrar que não será usado

- **Rastreio:** 333, 336, 306 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 5 · depois de E082 · paralelizável com E080, E081, E084, E085
- **Objetivo de negócio:** a opção de mapa mostrada funciona ou deixa de existir como pendência.
- **Tipo:** configuração/segredo/painel · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** D13 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **333:** Falta criar a chave de navegador restrita aos domínios e à API do mapa. O código já a aceita e o passo a passo está escrito. [docs/GOOGLE_MAPS.md seção 3 (maps-browser-key); src/components/map/hooks/useGoogleMapsLoader.ts:30-39.]
  - **336:** Falta criar o Map ID vetorial. Só tem efeito com a chave própria do item 333; sem ele o mapa Google usa o marcador antigo. [src/components/map/hooks/useGoogleMapsLoader.ts:45-47 (getGoogleMapsMapId só com chave própria)…]
  - **306:** As duas variáveis do Google no Vercel dependem da chave de navegador e do Map ID que o dono ainda não criou. São opcionais: sem elas o mapa Google usa o conector antigo e o padrão do sistema é Mapbox. [src/components/map/hooks/useGoogleMapsLoader.ts:30-46 (chave própria opcional)…]
- **Escopo — fazer:**
  1. Com D13 = só reserva: registrar o adiamento com data em `docs/GOOGLE_MAPS.md`.
  2. Com D13 = usar: criar a chave restrita aos domínios e o Map ID e cadastrar as duas variáveis na Vercel nos três ambientes.
- **Escopo — NÃO fazer:** não colar chave em chat ou PR.
- **Arquivos/objetos esperados:** `docs/GOOGLE_MAPS.md`; `scripts/ci/vercel-env-baseline.json`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] Adiado: decisão com data no documento
  - [ ] Usado: mapa do Google abre em produção sem aviso de versão limitada, e domínio de fora recebe RefererNotAllowedMapError
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Inventário atualizado: 333, 336, 306 → resolvido (E083)
- **Evidência a anexar no fechamento:** aprovação, estado antes e depois (sem valor de segredo) e prova do comportamento.
- **Rollback:** voltar ao estado anterior registrado.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E084 — Pôr o Google como reserva automática do mapa

- **Rastreio:** 380 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 5 · depois de E079, E082 · paralelizável com E083, E085, E086, E087
- **Objetivo de negócio:** se o Mapbox cair ou travar por orçamento, a rota continua saindo.
- **Tipo:** configuração/segredo/painel · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** D13 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):**
  - **380:** Em código a queda do Mapbox já passa para o Google na mesma chamada, mesmo com a reserva declarada como Mapbox, e isso tem teste. Falta a prova em execução e um buraco: se o Mapbox for bloqueado por orçamento, só vale a reserva declarada, que em… [supabase/functions/geo-gateway/failover.ts (callWithFailover) e resolver.ts:141-156 (failoverFor)…]
- **Escopo — fazer:**
  1. Em `/settings/maps`, trocar a reserva para Google nas seis funções que têm par.
  2. Provar a queda em ambiente de teste com chave inválida.
  3. Corrigir a seção 6 de `docs/RUNBOOK_MAPBOX.md`.
- **Escopo — NÃO fazer:** não mudar o provedor principal.
- **Arquivos/objetos esperados:** `docs/RUNBOOK_MAPBOX.md`; `docs/MAPBOX.md`; `supabase/functions/geo-gateway/failover.test.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] `SELECT function, fallback_provider FROM geo_settings` → google nas seis
  - [ ] Resposta de teste com `X-Geo-Provider: google` e `X-Geo-Fallback: mapbox:<código>`
  - [ ] PR mergeada na `main` com checks verdes
  - [ ] Inventário atualizado: 380 → resolvido (E084)
- **Evidência a anexar no fechamento:** aprovação, estado antes e depois (sem valor de segredo) e prova do comportamento.
- **Rollback:** voltar ao estado anterior registrado.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E085 — Montar a lista de chaves a trocar e a ordem segura

- **Rastreio:** 262, 264, 295 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 5 · depois de E003 · paralelizável com E082, E083, E084, E088
- **Objetivo de negócio:** a troca acontece sem parar o sistema.
- **Tipo:** documentação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo (da auditoria):** detalhe reservado (regra 12); partir da linha do item em `itens.csv`.
- **Escopo — fazer:**
  1. Tabela em `docs/SECURITY.md`: chave, dono, última troca, próxima troca, quem depende dela.
  2. Escrever a ordem e a conferência depois de cada uma, partindo de P-04.
  3. Tirar o Bitrix24 da rotina em `docs/audit_report.md`.
- **Escopo — NÃO fazer:** nunca escrever valor, trecho ou formato de chave.
- **Arquivos/objetos esperados:** `docs/SECURITY.md`; `docs/pendencias/P-04-rotacionar-jwt-secret-painel.md`; `docs/agentes/banco.md`; `docs/audit_report.md`; `SECURITY_CHECKLIST.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Tabela com todas as chaves de E003
  - [ ] Ordem de troca com 1 conferência por chave
  - [ ] PR mergeada na `main` com checks verdes
- **Evidência a anexar no fechamento:** link da PR e saída dos comandos.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).

### E086 — Trocar as chaves da Lalamove, do Google antigo e as senhas da lista

- **Rastreio:** 262 (`itens.csv` de 14/12)
- **Onda / ordem:** Onda 5 · depois de E085 · paralelizável com E083, E084, E088, E089
- **Objetivo de negócio:** quem copiou uma chave antiga perde o acesso.
- **Tipo:** configuração/segredo/painel · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D11 (seção 3) — bloqueada até a resposta
- **Contexto mínimo (da auditoria):** detalhe reservado (regra 12); partir da linha do item em `itens.csv`.
- **Escopo — fazer:**
  1. Trocar uma por vez, na ordem de E085: gravar a nova, conferir, revogar a antiga.
  2. Registrar só nome e data.
- **Escopo — NÃO fazer:** não trocar duas ao mesmo tempo.
- **Arquivos/objetos esperados:** `docs/SECURITY.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (regra 10)
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] Para cada chave: a antiga → 401 e a nova → 200
  - [ ] `check-external-api` verde após cada troca
  - [ ] PR mergeada na `main` com checks verdes
- **Evidência a anexar no fechamento:** aprovação, estado antes e depois (sem valor de segredo) e prova do comportamento.
- **Rollback:** voltar ao estado anterior registrado.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar (regra 11).
