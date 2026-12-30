# Migrations arquivadas, nao aplicadas

Estas migrations sairam de `supabase/migrations/` sem nunca terem rodado em producao.
Ficam aqui como registro do que foi tentado e por que foi recusado.

## 20270110010000_visoes_respeitam_quem_consulta.sql

Ligava `security_invoker = true` nas quatro visoes de operador (`drivers_safe_view`,
`lalamove_stops_operator_view`, `notification_messages_operator_view`, `orders_operator_view`).

**Motivo do arquivamento (medido em clone da producao, 30/12/2026):** com `security_invoker = true`
a visao le a tabela base com o papel de quem consulta, e em producao o `authenticated` nao tem
SELECT de tabela em `drivers`, `lalamove_orders` nem `lalamove_stops`. Sem grant de tabela, a
visao devolve `permission denied for table` (42501) para **todos** os papeis, inclusive
administrador, e a tela para inteira: `drivers_safe_view` deixa de abrir para o operador.

## 20270110011000_visoes_alcancam_as_tabelas_base.sql

Era o remendo da anterior: dava `GRANT SELECT ON TABLE` (tabela inteira) em `lalamove_stops`,
`notification_messages` e `lalamove_orders` para o `authenticated`, para a visao invoker
conseguir ler.

**Motivo do arquivamento:** grant de tabela libera as colunas cruas de telefone
(`lalamove_orders.customer_phone`, `.driver_phone`, `.pickup_contact_phone`), que hoje a
producao NEGA por coluna. A tela continuaria mascarada, mas a API passaria a entregar o telefone
inteiro direto na tabela. Prova: com a 011000, operador e leitor leem o telefone inteiro na
tabela; sem ela, `permission denied`.

## O que substitui as duas

`20270110017000_visoes_e_telefone_por_papel.sql` (na mesma entrega): as visoes ficam
`security_invoker = false` e ganham `WHERE` por papel; o telefone sai mascarado da visao para
quem nao e administrador ou gerente; nenhum grant de tabela em `drivers`, `lalamove_orders` nem
`lalamove_stops`; `lalamove_stops.contact_phone` e `notification_messages.recipient_phone`
deixam de ser legiveis direto na tabela (o REVOKE por coluna preserva a escrita de quem ja a tem).