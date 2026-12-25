# Linha de base de regressão — Lalamove V2

> Rode antes e depois de cada fatia. O que importa é o **resultado esperado** de
> cada comando, não número de arquivo: números envelhecem em dias e fazem um
> agente confundir defasagem do documento com regressão que ele mesmo causou.
>
> Reescrita em 2026-12-05 pelo agente (etapa 272 do `docs/qa/04-PLANO.md`):
> a versão anterior trazia carimbo de data errado e um inventário quantitativo
> que já nascia desatualizado. O inventário mora em `inventario/estado/`, que é
> o lugar certo (ver `inventario/estado/README.md`) — aqui fica só o que se prova rodando comando.
>
<<<<<<< HEAD
> **Correção de 2026-12-17 (item 827), ajustada em 2026-12-22 (item 870):** a versão anterior apontava
> para um mapa do repositório que não existe em `docs/`. O inventário de fato é gerado por
> `scripts/inventario/` e versionado em `inventario/estado/`.
=======
> **Correção de 2026-12-17 (item 827):** a versão anterior apontava para `docs/mapa-repo.md`, arquivo que
> não existe. O inventário de fato é gerado por `scripts/inventario/` e versionado em `inventario/estado/`.
>>>>>>> origin/claude/fix-lote-edge-front-261217-2145

## Comandos de validação

Rode na raiz do repo, na branch de trabalho, com `node_modules` instalado.

| # | Comando | Resultado esperado | O que cobre |
|---|---|---|---|
| 1 | `npx tsc --noEmit -p tsconfig.app.json` | exit 0 | tipos de toda a aplicação |
| 2 | `npm run lint` | exit 0 (os warnings não derrubam) | ESLint |
| 3 | `npx vitest run` | exit 0, 0 falhas | testes unitários de `src/` |
| 4 | `node --test scripts/ci/*.unit.mjs` | exit 0, `fail 0` | testes dos próprios guardas de CI |
| 5 | `node scripts/ci/check-test-inventory.mjs` | exit 0 | todo teste novo está registrado no inventário |
| 6 | `supabase start && supabase db reset` | exit 0, cadeia inteira aplicada | a cadeia de migrations aplica do zero |

O item 6 exige Docker e um `project_id`/portas livres no `supabase/config.toml`
(ele colide com outros projetos Supabase na mesma máquina — use um
`config.toml` temporário com portas próprias e restaure antes de commitar).
Foi o item que provou a etapa 240: a cadeia quebrava em 21 pontos e hoje
completa.

Se um comando falhar, o primeiro passo é comparar com a `main`:

```bash
git stash && <comando> ; git stash pop
```

Falhou nas duas → é herdado, vai para "Próximos passos". Falhou só na sua
branch → é regressão sua.

## Estado real do banco de produção

**Não conclua que produção é inverificável.** O espelho do banco está na branch
`contexto`, em `docs/contexto/supabase/` (schema, policies, RLS, crons e
funções dumpados). Na `main` esse diretório não existe — é a branch que você
precisa ler:

```bash
git fetch origin contexto
git show origin/contexto:docs/contexto/supabase/<arquivo>
```

O projeto de produção é `iecgydonctmabiijadsf`. Regras de acesso em
`docs/agentes/banco.md`.

## Pendências que não são desta linha de base

Rotação do `JWT_SECRET` no painel está em
`docs/pendencias/P-04-rotacionar-jwt-secret-painel.md`. As vulnerabilidades de
npm que a versão antiga listava aqui foram tratadas pelas PRs #91 e seguintes;
quem mede isso hoje é o job `security` do CI
(`npm audit --audit-level=high --omit=dev`), não este documento.

## Documentos de auditoria (origem do backlog)

| Documento | Papel | Data | Obs |
|---|---|---|---|
| docs/audit_report.md | checklist Implementado vs. Pendente (seção 5) | 14/05/2026 | Desatualizado: marca MFA "Parcial", mas useMFA.ts/MFAEnroll/MFASettings/MFAVerify/Passkey* existem |
| docs/LEVANTAMENTO_COMPLETO_FUNCIONALIDADES.md | inventário quantitativo | 15/03/2026 | sem marcação de status |
| o glossário/lacunas gerado na branch `contexto` (branch `contexto`) | lacunas técnicas | 2026-11-20 | gerado automaticamente |
| docs/agentes/* | regras de domínio e banco | atual | autoritativo |