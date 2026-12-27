# Testes SQL das funções geo

`supabase/tests/run.sh` valida o trigger `geo_evaluate_tracking` — o código que calcula
distância até a próxima parada, `is_on_route`, avança `next_stop_index` (etapa 46) e emite
os eventos de geofence e `ETA_DELAY` (etapa 50).

**Por que existe:** nenhum job de CI sobe Postgres (`ci.yml` roda Deno, Vitest e
`node --test`), então o SQL dessas funções nunca é executado em lugar nenhum antes de ir
para produção. Este harness é a única forma de exercitá-las sem tocar o banco real.

```bash
bash supabase/tests/run.sh
```

Sobe um `postgres:16-alpine` descartável, carrega os stubs e roda os cenários. Nada é
gravado no banco de produção e o container é removido ao final.

## Como funciona

| Arquivo | Papel |
| --- | --- |
| `run.sh` | Sobe o container e orquestra. Regenera `01_functions.sql` e `03_fixture.sql` a cada execução. |
| `00_stubs.sql` | DDL mínimo das tabelas reais (`lalamove_orders`, `active_tracking`, `order_geo_events`, `job_queue`, …) com os tipos de produção. Não é migration. |
| `01_functions.sql` | **Gerado.** Cópia literal das funções reais extraídas das migrations — garante que o teste exercita o código que vai para produção. |
| `03_fixture.sql` | **Gerado.** Converte `fixtures/route_curitiba.json` em tabela. |
| `05_policies_rls.sql` | **Gerado.** `DROP`/`CREATE POLICY` reais das tabelas sensíveis (na ordem das migrations) + `has_role()` real + RLS ligada. Alimenta o `04`. |
| `02_scenarios.sql` | Os 18 cenários. Falha = `RAISE EXCEPTION` + `ON_ERROR_STOP`. |
| `agregados_de_entrega.{setup,test}.sql` | RPCs de Métricas de Entregas e Mapa de Calor, em banco próprio e sobre a migration real: resultado igual ao `fixtures/agregados_de_entrega.json` (o mesmo que o vitest de paridade usa), RLS respeitada e `anon` sem execute. |
| `04_rls_negativa.sql` | Suíte **negativa** de RLS: prova que `anon`, usuário sem papel e `operator` são *bloqueados*. Só um teste que falha quando a RLS cai vale alguma coisa. |

Porta padrão `55433`; use `PG_TEST_PORT` para trocar.

## Cenários cobertos

1. `ETA_DELAY` emitido com atraso real (`late_minutes = 90`) e idempotente no 2º UPDATE.
2. Pedido no prazo não gera `ETA_DELAY`.
3. Pedido sem `scheduled_at` não gera evento e não levanta exceção.
4. Avanço de parada após 2 ciclos no raio: `next_stop_index` 0→1, `arrived_at` preenchido, `near_stop_cycles` zerado, distância recalculada para a entrega.
5. `PICKED_UP` avança a parada já no primeiro ciclo.
6. `tracking_status` diferente de `ACTIVE` não avalia nada.
7. O trigger **não** enfileira `route_plan` — quem faz isso é o cron `refresh_geo_jobs` (evita job duplicado = chamada paga duplicada).
8. Os 40 pontos de `fixtures/route_curitiba.json` mantêm `is_on_route = true`.
9. Desvio de 500 m marca `is_on_route = false` e acumula `off_route_cycles`.
10. Voltar para a rota zera `off_route_cycles`.
11. Alerta da entrega carrega destinatário de `lalamove_stops.contact_name`/`contact_phone` (`role`, `name`, `to`) — sem esses campos o WhatsApp sai sem destinatário e falha sem erro.
12. Destinatário da **coleta** resolvido pela config/telefone do pedido (etapa 59).
13. Lockout de login (`check_login_lockout_v2` / `record_failed_login_v2` / `clear_login_attempts`) contra a função real do banco.
14. Motorista a 3 km com ETA alto **não** emite aproximação, e a distância gravada reflete os 3 km.
15. ETA baixo com distância grande avisa mesmo assim — o critério é "raio OU ETA", o que vier primeiro (decisão D4).
16. Funções puras de geometria: `geo_haversine_m`, `geo_point_to_segment_m` e `geo_point_to_polyline_m` (7 asserções, inclusive polilinha vazia devolvendo `NULL`).

Os cenários 14 a 16 vieram de `geo_trigger.test.sql` e `geo_functions.test.sql`, que eram
executados por um job de CI que recortava a migration por faixa de linha fixa — qualquer
linha nova no arquivo deslocava o recorte e o job passava a testar outra coisa (etapa 225).

## Suíte negativa de RLS (`04_rls_negativa.sql`, AT-12)

Os 18 cenários acima testam cálculo. Este arquivo testa **recusa**: assume um papel
(`anon`, `authenticated` sem papel, `operator`, `admin`, `service_role`), aponta o JWT
simulado (`request.jwt.claim.sub`, que o stub de `auth.uid()` lê) e prova o que cada um
pode e o que não pode em `active_tracking`, `tracking_events`, `alerts`, `alerts_sent`,
`lalamove_orders`, `lalamove_stops`, `drivers`, `driver_approval_queue`,
`driver_incidents`, `lalamove_status_history`, `user_roles`, `permissions` e
`role_permissions`.

Cobre:

| Bloco | Prova |
| --- | --- |
| 1 | `anon` não lê nenhuma das tabelas sensíveis, não insere em `alerts` nem em `active_tracking` (o vetor do "mapa simulado dispara aviso real"), não altera nem apaga rastreamento. |
| 2 | `authenticated` **sem nenhum papel** continua bloqueado (`has_role` falso). |
| 3 | `operator` lê rastreamento e insere alerta (permitido), mas **não** apaga alerta. |
| 4 | `admin` apaga. |
| 5 | `service_role` lê tudo (`BYPASSRLS`). |
| 6 | RBAC (`user_roles`, `permissions`, `role_permissions`): `anon`, sem papel, `operator`, `manager` e `admin` em aal1 não inserem, alteram nem apagam; cada um lê só o que o papel permite. |
| 7 | `admin` com aal2 grava nas três tabelas de RBAC. |
| 8 | Regressão: nenhuma das tabelas pode ter policy para `anon` — foi o bug de `20260828000001_seed_fix_rls.sql`, corrigido em `20261122150100_fix_public_rls_bypass.sql`. |

As policies vêm **literais** das migrations (`05_policies_rls.sql`), inclusive os `DROP` das
migrations de correção: sem eles, policies permissivas antigas sobreviveriam no harness e o
teste acusaria um vazamento que a produção já fechou.

Validado por mutação (2026-12-13): desligar RLS em `active_tracking` faz o teste falhar com
`anon leu 1 rastreamentos ao vivo`; recriar a policy `"Public can view alerts"` faz falhar
com `anon leu 1 alertas`. Um teste que continua verde nos dois casos não protege nada.
