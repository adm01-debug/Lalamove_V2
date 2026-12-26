# Replay das migrations do zero

`bash scripts/db/replay.sh` aplica toda a cadeia de `supabase/migrations/` num Postgres descartável
(uma transação por arquivo, como o Apply Migrations) e reprova se alguma quebrar. Sem `PGHOST` sobe um
cluster temporário (`initdb`); com `PGHOST` usa o servidor, que precisa ser local. O CI roda o mesmo
script em Postgres 17 (`.github/workflows/replay-migrations.yml`, **não obrigatório**).

Sem `PGHOST` o cluster é apagado ao sair. Para testar comportamento de banco, suba um Postgres local, rode
com `PGHOST`/`PGPORT`/`PGUSER` e use depois o banco `replay_migrations` (recriado a cada execução).

## O que ele não prova

- `replay-stubs.sql` é o mínimo do Supabase (`auth`, `storage`, `cron`, `net`, `vault`, papéis e default
  privileges): nada é executado por cron nem sai pela rede.
- Não é `supabase db reset` (não testado com a CLI): sem as exceções abaixo a cadeia não passa, e as
  primeiras quebras são de ordem entre migrations, independentes dos stubs.
- O schema final não é idêntico ao de produção (o script compara só os nomes das tabelas com
  `inventario/estado/banco.json`, sem reprovar).
- Roda como superusuário: erro de permissão ou de dono que ocorreria no Supabase passa aqui.

## Exceções (`replay-excecoes/`)

Uma por migration que quebra, com o mesmo nome do arquivo: `-- erro:` (trecho exato do erro esperado) e
`-- motivo:`. SQL no corpo roda antes da migration, na mesma transação; sem SQL, a migration é pulada.
`_limpeza-bitrix.sql` desfaz o que os ajustes do Bitrix criaram, logo depois da migration `ANCORA_BITRIX`
de `replay.sh`. O script reprova exceção que ficou obsoleta, que falha com outro erro ou que aponta para
arquivo inexistente, e também a âncora ausente.

Migration aplicada não se edita. Migration **nova** que quebra o replay se corrige na própria migration,
não com exceção nova. Se a falha for lacuna dos stubs (objeto que o Supabase tem e o stub não, como
`storage.filename` ou `auth.mfa_factors`), complete `replay-stubs.sql`.
