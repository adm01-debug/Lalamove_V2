# P-04 · Roque de JWT_SECRET no painel Supabase (rotação)

**Status:** Acao do dono (exige o painel Supabase; esta sessao so tem PAT de projeto, ver "Decisao pendente")
**Origem:** sessões anteriores — JWT_SECRET legacy ainda válida assinando service_role via HS256

## Contexto
- **NAO VERIFICADO que as chaves tenham sido invalidadas.** A evidencia de 2026-11-22 (docs/agentes/banco.md:69-115)
  mostra que o JWT `service_role`/`anon` ativo tem `iat` igual ao `created_at` do projeto (2026-08-02) — e a
  chave original, nao uma chave nova. O commit `b819be8` (78/78 respostas 401 nos crons 18/19) prova algo
  quebrando em producao em 20/11, mas nao uma rotacao de chave. Tratar como risco ABERTO: a chave vazada em
  08/11 muito provavelmente continua valida.
- Resíduo ativo: JWT_SECRET do painel (era pré-rotação) ainda assina JWT com claim service_role — risco real enquanto válida.
- Confirmação: assinatura HS256 com o JWT_SECRET gera token com role service_role aceito pelo PostgREST.
- **Reconferido em 2026-12-03** (`GET /v1/projects/iecgydonctmabiijadsf/api-keys`): as chaves `anon` e `service_role` continuam existindo com `type: legacy`, e a chave `secret` `default` tambem tem `inserted_at`/`updated_at` iguais ao `created_at` do projeto (2026-08-02T11:25:56Z). Nada foi rotacionado desde a criacao do projeto ? o risco segue ABERTO, sem mudanca em relacao a 22/11.
- **Reconferido em 2026-12-07** (Management API `api-keys` + `cron.job` + `vault.decrypted_secrets` + `pg_proc`):

  | verificação | resultado |
  |---|---|
  | `anon` / `service_role` `type: legacy` ainda existem | 2 chaves, `exp` = **2036-08-01** (válidas por mais 10 anos) |
  | crons que assinam JWT legacy (`command LIKE '%eyJ%'`) | **0 de 21** |
  | funções no banco com JWT hardcoded | **0** |
  | segredo que os crons usam (`vault.invoke_edge()` → `dispatcher_key`) | `sb_secret_Pflus…` — **não é JWT** (`LIKE 'eyJ%'` = false) |

  Os 21 crons chamam `public.invoke_edge('...')`, que lê `dispatcher_key` do Vault: uma chave `sb_secret_*`,
  não um JWT assinado pelo `JWT_SECRET`. **Rotacionar o JWT_SECRET derruba as duas chaves legacy e não
  toca em cron, edge ou front** — o aviso de "reagendar os crons depois de rotacionar" que estava abaixo
  não se aplica a este projeto (era herança do Zapp Web V2). O `sb_secret` tem `secret_jwt_template:
  {role: service_role}` registrado na chave, mas **não é** um JWT: continua funcionando como `Bearer`
  depois da rotação.

## Impacto no negócio
- Quem tiver o JWT_SECRET antigo (vazou em b4d7a5d no git, 2026-11) acessa o banco com privilégio total.

## Decisão pendente
- Rotacionar JWT_SECRET no painel Supabase (Settings -> API -> JWT Settings), acao do dono. Sem o novo valor, o gate 401 e o login nao podem ser revalidados de ponta a ponta.
- **Por que nao foi feito por agente:** o PAT disponivel e de projeto (so `/v1/projects/...`); rotacionar o JWT exige o painel.
- **Passo de volta:** a rotação invalida **apenas** as chaves `anon`/`service_role` legacy. Crons e edges usam
  o `sb_secret` do Vault e não são afetados (verificado em 2026-12-07, tabela acima). O que pode quebrar é
  cliente externo que ainda carregue uma das chaves legacy em env — reconferir `ANON_KEY`/`SERVICE_ROLE_KEY`
  no Vercel e nos secrets do GitHub antes de confirmar. Depois, rodar P-05.

## Passo a passo da migração de formato (preparado em 2026-12-24)
Alternativa mais simples do que trocar o `JWT_SECRET`: **desligar as chaves legadas** (`anon` e `service_role`) no
painel. É reversível em um clique, vale para as duas ao mesmo tempo e não derruba quem está logado, porque o
`JWT_SECRET` das sessões não muda. É o mesmo roteiro já executado no Sentinela V2 em 2026-12-12.

O código precisava de um ajuste antes: a chave `sb_secret_*` não é JWT, e cinco edges (`send-notification`,
`geo-gateway`, `route-analyzer`, `geo-admin` e `simulate-driver-movement`) reconheciam a chamada interna só
pelo claim `role`. Agora `_shared/serviceKey.ts` reconhece os dois formatos, então a ordem abaixo não tem janela de
indisponibilidade.

1. Mergear o ajuste e confirmar o deploy das edges (`deploy-edges.yml` verde).
2. Conferir que `VITE_SUPABASE_PUBLISHABLE_KEY` começa com `sb_publishable_` na Vercel (produção) e nos secrets do
   GitHub. Se não começar, trocar e publicar o front **antes** do passo 4.
3. Conferir que nenhum consumidor externo (N8N, worker MCP, planilha) ainda usa `anon`/`service_role` legada.
4. Painel Supabase → Settings → API Keys → Legacy → **Disable**.
5. Provar em até 5 minutos: login e mapa no front; um ciclo de `job-worker` e de `check-driver-alerts` com 200;
   nenhuma `send-notification` com 401/403 nos logs.
6. Se algo falhar: mesmo painel → **Re-enable**. Volta em segundos, sem deploy.

## Relacionado
- P-05 (revalidar mcp-query após rotação); PR #80/#81 (remover segredos do código, já no main).
