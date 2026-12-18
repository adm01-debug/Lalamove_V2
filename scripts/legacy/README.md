# scripts/legacy — scripts avulsos de sessões antigas (arquivados, não apagados)

Movidos para cá no item 78 (`PD-SCRIPTS-PERMISSIVOS`) do CSV
`docs/auditorias/orfaos-e-pendencias-2026-12-14/itens.csv`. São one-offs de diagnóstico e reparo escritos
em sessões anteriores: nenhum é chamado por `package.json`, CI, Makefile ou `src/`, e vários deles
aplicam SQL com privilégio de serviço.

## Por que estão aqui e não na raiz

`apply-*.ts`, `fix-*-via-api.ts` e irmãos criam policy `FOR ALL TO authenticated USING (true)` e
`GRANT ALL ... TO anon` (ver `docs/agentes/banco.md` > Armadilhas já pagas): rodar "para destravar"
reabre o banco para acesso anônimo. Ficavam soltos ao lado dos scripts vivos, à mão de quem digitasse
`scripts/` + Tab.

Eles **não foram apagados** porque são trabalho de outra sessão e podem descrever um reparo que ainda
interesse. Se um deles for necessário, leia o SQL que ele aplica e transforme em migration
(`supabase/migrations/`) com policy específica por papel — o caminho normal de mudança de banco.

## Regra

- Não rodar contra produção. Nenhum deles é suportado.
- Não mover de volta para `scripts/`. Script útil continua em `scripts/ci/`, `scripts/inventario/`,
  `scripts/db-audit/`, `scripts/qa/` etc.
- Script que for promovido a ferramenta de verdade sai daqui com teste e passo de CI.
