# Resgate de trabalho de agentes encontrado em bancos Docker orfaos

Estes arquivos **nao sao migrations** e **nao devem ser aplicados automaticamente**.
Cada `.sql` traz a definicao (DDL) de objetos que existiam em bancos de teste criados por agentes
(volumes Docker orfaos) e que **nao apareciam em nenhuma migration** deste repositorio nem de outro.

Foram preservados aqui para nao se perder nada antes da limpeza desses volumes. Muitos itens sao
sondas descartaveis (`dbg*`, `trg1`, `nova3`...). Outros podem ser trabalho real; revisar e, se for o
caso, transformar em migration propria.

Backup completo (esquema + dados logicos de todos os bancos auditados): `D:\Backups\docker-db-dumps-20261221`.

| Arquivo (hash do esquema) | Bancos que o continham | Objetos |
|---|---|---|
| `3f2a4525c1d5.sql` | 1 | TABLE:lalamove_order_stops, TABLE:geo_events, FUNCTION:f_diag, TRIGGER:tg_nn, TABLE:driver_gps_last, TRIGGER:tg_old, TRIGGER:tg_diag, FUNCTION:f_nn, FUNCTION:f_old |
| `62d557b0a66a.sql` | 1 | TABLE:job_queue2 |
