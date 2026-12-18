# P-10 · Scripts com chaves legacy hardcoded (12+ arquivos de diagnóstico)

**Status:** OBSOLETO quanto ao codigo (limpeza da PR #80 no main); resta a rotacao, que e o P-04

> **Correção de 2026-12-17 (item 825):** a versão anterior desta pendência dizia que `scripts/` só tinha
> `seed-database`, `pre-commit-secrets` e `ai-context`. Hoje `scripts/` tem **27 scripts** (incluindo
> `ci/`, `inventario/`, `geo/`, `db-audit/`, `eslint/`, `graphify/`, `docs/`). A varredura de segredo foi
> refeita e continua limpa: os únicos matches são o padrão do detector e a fixture citada abaixo.
**Origem:** auditoria de segredos 2026-11-26 (sessão)

## Contexto
- scripts/seed-database.ts (único referenciado em package.json, npm run seed) foi corrigido via PR #93 (lê SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY de env vars; service role de verdade). PR #93 MERGEADA 2026-11-26.
- Os ~12 scripts de diagnostico com chave hardcoded nao existem mais: a limpeza da PR #80 esta no codigo e a
  varredura da auditoria de 2026-11-26 em `scripts/` nao achou nenhum segredo real (os unicos matches sao o
  padrao do detector em `scripts/pre-commit-secrets.sh:33` e uma fixture em `scripts/ai-context/cenarios.mjs:133`).
  Item OBSOLETO quanto ao codigo.
- **NAO VERIFICADO que aquelas chaves tenham sido invalidadas ? a evid?ncia de 2026-11-22 indica que continuam v?lidas** (ver P-04 e `docs/agentes/banco.md:69-115`). O que resta, portanto, n?o ? limpeza de c?digo: ? a rota??o das chaves legacy, acompanhada no P-04.

## Decisão (registrada)
- Manter os scripts de diagnóstico como estão: sem referência ativa, sem regressão funcional. NÃO hardcodar a secret nova neles.
- O que ainda existe em `scripts/`: so os arquivos vivos do dia a dia (`seed-database.ts`, `pre-commit-secrets.sh`, `ai-context/*`). A varredura de 2026-12-03 em `scripts/` confirma que nao ha segredo real, apenas o padrao de deteccao (`pre-commit-secrets.sh:33`) e uma fixture sintetica (`ai-context/cenarios.mjs:133`).
- Se um script precisar rodar, exportar SUPABASE_SERVICE_ROLE_KEY / SUPABASE_ACCESS_TOKEN no ambiente (regra de docs/agentes/banco.md).

## Impacto no negócio
- Nenhum enquanto as chaves antigas estiverem invalidadas — o que NAO esta verificado (P-04). Se elas seguirem
  validas, o risco e o de P-04: acesso com privilegio total ao banco de producao. O codigo em si ja foi limpo.
