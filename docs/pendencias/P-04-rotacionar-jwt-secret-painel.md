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

## Impacto no negócio
- Quem tiver o JWT_SECRET antigo (vazou em b4d7a5d no git, 2026-11) acessa o banco com privilégio total.

## Decisão pendente
- Rotacionar JWT_SECRET no painel Supabase (Settings -> API -> JWT Settings), acao do dono. Sem o novo valor, o gate 401 e o login nao podem ser revalidados de ponta a ponta.
- **Por que nao foi feito por agente:** o PAT disponivel e de projeto (so `/v1/projects/...`); rotacionar o JWT exige o painel.
- **Passo de volta:** a rotacao invalida as chaves legacy usadas pelos crons (`pg_cron`/`pg_net` com a service_role antiga) e por scripts com env antigo ? depois de rotacionar, reagendar os crons com a chave nova (sem commitar o valor) e rodar P-05.

## Relacionado
- P-05 (revalidar mcp-query após rotação); PR #80/#81 (remover segredos do código, já no main).
