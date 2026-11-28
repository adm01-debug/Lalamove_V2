# P-04 · Roque de JWT_SECRET no painel Supabase (rotação)

**Status:** Ação do dono (sem MCP disponível para o painel)
**Origem:** sessões anteriores — JWT_SECRET legacy ainda válida assinando service_role via HS256

## Contexto
- **NAO VERIFICADO que as chaves tenham sido invalidadas.** A evidencia de 2026-11-22 (docs/agentes/banco.md:69-115)
  mostra que o JWT `service_role`/`anon` ativo tem `iat` igual ao `created_at` do projeto (2026-08-02) — e a
  chave original, nao uma chave nova. O commit `b819be8` (78/78 respostas 401 nos crons 18/19) prova algo
  quebrando em producao em 20/11, mas nao uma rotacao de chave. Tratar como risco ABERTO: a chave vazada em
  08/11 muito provavelmente continua valida.
- Resíduo ativo: JWT_SECRET do painel (era pré-rotação) ainda assina JWT com claim service_role — risco real enquanto válida.
- Confirmação: assinatura HS256 com o JWT_SECRET gera token com role service_role aceito pelo PostgREST.

## Impacto no negócio
- Quem tiver o JWT_SECRET antigo (vazou em b4d7a5d no git, 2026-11) acessa o banco com privilégio total.

## Decisão pendente
- Rotacionar JWT_SECRET no painel Supabase (ação manual do dono). Sem o novo valor, o gate 401 e o login não podem ser revalidados de ponta a ponta.

## Relacionado
- P-05 (revalidar mcp-query após rotação); PR #80/#81 (remover segredos do código, já no main).
