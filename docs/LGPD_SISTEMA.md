# LGPD — inventário do sistema inteiro (item 101)

Fecha a pendência técnica do item 101 da auditoria
`docs/auditorias/orfaos-e-pendencias-2026-12-14`. O documento
`docs/LGPD_MENSAGERIA.md` cobre só a mensageria (etapa 142); este cobre o
restante do tratamento: rastreamento GPS, comprovante de entrega, cadastro de
motorista, contatos externos e telemetria de segurança.

**Pendência que continua aberta:** o **nome do encarregado (DPO)** e o canal de
contato do titular são decisão do controlador (dono do negócio). Enquanto não
forem definidos, o pedido de titular é atendido pelo suporte com prazo de 15 dias
(art. 19). Ver "Próximos passos" no fim.

## Como este inventário foi levantado

Varredura em `public` do banco de produção
(`pg_class` + `pg_attribute`, colunas de PII por nome), em 2026-12-17:
**51 tabelas com dado pessoal**, todas com RLS habilitada. As contagens e
nomes abaixo vêm dessa consulta, não de suposição.

## Grupos de titulares

| Titular | Quem é | Dado principal |
|---|---|---|
| Motorista (autônomo) | prestador que executa a corrida | nome, telefone, foto, posição GPS |
| Contato do pedido | responsável na coleta ou no recebimento | nome e telefone de contato |
| Cliente da carga | quem contratou o frete | nome, telefone, endereço de entrega |
| Usuário do sistema | funcionário que opera o painel | e-mail, IP, dispositivo, passkey |
| Contato externo | fornecedor/parceiro espelhado do Singu | e-mail, CNPJ |

## Onde o dado pessoal vive

### Pedido e rastreamento

| Tabela | Dado pessoal | Por que existe |
|---|---|---|
| `lalamove_orders` | `customer_name`, `customer_phone`, `delivery_address`(+`_components`), `delivery_latitude`, `delivery_longitude`, `pickup_*`, `driver_name`, `driver_phone` | executar e comprovar o transporte |
| `lalamove_stops` | `contact_name`, `contact_phone`, `address`, `latitude`, `longitude` | multi-paradas |
| `tracking_events_y*` (9 partições) + `tracking_events_default` | `latitude`, `longitude` | histórico da rota, para defesa em reclamação |
| `order_geo_events` | `driver_lat`, `driver_lng` | disparo do aviso "chegando" (raio e ETA) |
| `driver_locations` | `latitude`, `longitude` | posição atual do motorista em rota |

### Motorista

| Tabela | Dado pessoal |
|---|---|
| `drivers` | `name`, `phone`, `photo_url` |
| `driver_approval_queue` | `driver_name` e documentos de aprovação |
| `user_devices`, `user_passkeys`, `mfa_sessions` | dispositivo, IP, nome amigável da chave |

### Mensageria

Coberto por `docs/LGPD_MENSAGERIA.md` — `notification_messages`,
`notification_optouts`, `alerts.metadata.text`.

### Segurança e auditoria

`login_attempts`, `password_reset_requests`, `password_reset_tokens`,
`new_device_alerts`, `rate_limit_logs`, `ip_whitelist`: e-mail e IP, para
autenticar e conter abuso. `auth_logs` guarda o log de acesso.

### Espelho de terceiros

`ext_contatos` (e-mail), `ext_empresas` (CNPJ), `ext_colaboradores` (e-mail):
dado que vem do Singu, dono da informação. O Lalamove não é controlador desses
registros — não corrige nem exclui aqui, encaminha ao sistema dono.

### Telemetria

`query_telemetry`, `runtime_error_logs`, `cron_job_logs`, `security_test_logs`:
guardam nome de tabela/função/erro, não conteúdo de linha.

## Base legal por finalidade

| Finalidade | Base legal (LGPD art. 7º) |
|---|---|
| Executar a corrida e informar o cliente | V — execução de contrato |
| Rota e comprovante de entrega | V e II — contrato e defesa em processo |
| Aviso de chegada, atraso, lembrete | IX — legítimo interesse |
| Autenticação, antifraude, rate limit | IX e VI — legítimo interesse e exercício regular de direito |
| Guarda de log de acesso (Marco Civil, art. 15) | II — obrigação legal (6 meses) |

## Retenção

| Dado | Prazo | Como expira |
|---|---|---|
| Rota (`tracking_events_y*`) | 6 meses | cron `prune_tracking_events_partitions(6)` (jobid 2, dia 2 de cada mês) |
| Posição atual (`driver_locations`, `order_geo_events`) | durante a corrida | sobrescrita pela posição seguinte |
| Pedido e comprovante | 5 anos | obrigação fiscal/civil |
| Log de acesso (`auth_logs`) | 6 meses | obrigação do Marco Civil; sem expiração automática desde `20270105092000` (`cleanup_old_audit_logs()` fora da agenda, só sob demanda) |
| IP em `login_attempts` | 7 dias | `cleanup_old_login_attempts()` no cron diário `run_daily_cleanup_with_logging` (jobid 4) |
| Mensagem enviada (prévia) | 12 meses | ver `LGPD_MENSAGERIA.md` |
| Descadastro (`notification_optouts`) | permanente | precisa sobreviver a toda reimportação |

## Direitos do titular

- **Telefone digitado no pedido:** todo número informado em pedido ou parada fica em
  `pedido_telefones_digitados`, que só acrescenta (`20270110009500`). Não é apagado por edição, rotina nem pela
  exclusão abaixo; só administrador e gerente leem.
- **Exclusão de telefone:** `20261222091000_lgpd_esquecer_telefone.sql` expõe a
  RPC `lgpd_esquecer_telefone` (confirmada em produção), restrita a `service_role` e chamada pelo painel
  administrativo. Cobre `drivers.phone`, `lalamove_orders.*_phone` e
  `notification_optouts`.
- **Exclusão de e-mail de usuário:** mesma RPC, ramo de e-mail.
- **Acesso e correção:** exportação pelo painel (`report_presets`) para os dados
  do próprio titular.
- **Prazo de resposta:** 15 dias (art. 19), contados do pedido no suporte.

## Compartilhamento com terceiros

| Terceiro | Papel | O que recebe |
|---|---|---|
| Lalamove (API) | operador/parceiro | endereço e telefones do pedido, para atribuir motorista. O `metadata` enviado carrega **somente** o identificador interno do pedido (`internalOrderId`); contato do fornecedor, contato da coleta, componentes de endereço e regras internas de alerta ficam só no banco local (E021) |
| Zapp / Comtele / Zenvia | operador de canal | telefone e texto da mensagem daquele envio |
| Supabase | operador de infraestrutura | a base inteira, com RLS e criptografia em repouso |
| Vercel | operador de hospedagem | código e log de execução, sem base de dados |

## Segurança aplicada

- RLS habilitada em **todas** as 51 tabelas com dado pessoal.
- `service_role` só em edge function; o front usa a chave anônima com RLS.
- Senha nunca armazenada em claro; token de reset com hash e validade curta.
- Segredo de callback com rotação sem queda (item 400).

## Riscos residuais mapeados

1. `tracking_events` está particionada e o prune roda mensal (jobid 2), mas se
   o cron parar a rota passa dos 6 meses — não há alerta para prune atrasado.
2. `ext_*` espelha o Singu; pedido de titular sobre contato externo precisa ser
   encaminhado, e isso hoje é manual.
3. Fotografia do motorista (`drivers.photo_url`): não há bucket no Storage —
   a foto vive como URL externa em `drivers.photo_url`, então a política de
   acesso depende do provedor de origem, não do Lalamove.

## Próximos passos (decisão do dono)

- Nomear o **encarregado (DPO)** e publicar canal de contato do titular.
- Aprovar a retenção de 6 meses da rota (hoje é o que o cron faz).
