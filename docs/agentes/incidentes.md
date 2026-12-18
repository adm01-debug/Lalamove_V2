# Processo de incidentes e post-mortem — Lalamove V2

Item 111 da auditoria (`docs/auditorias/orfaos-e-pendencias-2026-12-14/itens.csv`).
Define o que fazer quando algo para de funcionar em produção, quem avisar e como
registrar o que aconteceu para que o mesmo problema não volte.

## 1. O que é um incidente

Qualquer falha em produção que quebre uma entrega para o cliente ou interrompa um
processo interno:

- pedido criado, cancelado ou com status errado na Lalamove;
- rastreamento parado (posição do motorista sem atualizar, rota sem ETA);
- alerta crítico que não chegou a ninguém (motorista bloqueado, desvio de rota,
  motorista parado, entrega atrasada, pedido cancelado, falha de integração);
- webhook da Lalamove recusado ou em atraso;
- fila de escrita da UAPI ou fila de notificações acumulando;
- login/importação de pedidos indisponível;
- qualquer vazamento ou acesso indevido a dados (trate junto com o dono — ver
  `docs/SECURITY.md` e `docs/LGPD_SISTEMA.md`).

Problema que ainda não afetou pedido nem usuário é **risco**, não incidente: anote
em `docs/agentes/pendencias-dono.md` ou nos itens da auditoria.

## 2. Severidades

| Severidade | Critério | Exemplo | Primeiro aviso |
| --- | --- | --- | --- |
| **P1 — Crítico** | Pedido/entrega comprometida ou dado exposto agora | webhook parado há mais de 15 min, integração Lalamove fora, alerta crítico sem nenhum destinatário | Dono na hora (WhatsApp/e-mail) + mural dos agentes |
| **P2 — Alto** | Uma função importante falha mas existe contorno | fila de notificações atrasada, escalonamento não está enviando, mapa sem ETA | Dono no mesmo dia |
| **P3 — Médio** | Degradação sem impacto direto em pedido | dashboards vazios, relatório atrasado, indicador errado | Registro no mural e na reunião do dia |
| **P4 — Baixo** | Incômodo ou aparência | texto errado, botão sem função | Vira item da auditoria; não abre incidente |

As severidades de alerta do sistema seguem o enum `alert_severity` (`INFO`,
`WARNING`, `CRITICAL`) — ver `supabase/functions/check-driver-alerts/index.ts` e
`supabase/functions/escalate-alerts/index.ts`. `CRITICAL` no sistema equivale a
P1/P2; `WARNING`, a P3.

## 3. Quem avisar e em quanto tempo

1. **Quem detectar** (pessoa ou agente) abre o incidente no mural
   `~/projetos/_registros/mural-agentes.md` com: horário, sintoma, pedido(s)
   afetado(s), severidade inicial.
2. **P1/P2**: avisar o dono **imediatamente** (mensagem direta; o número está em
   `docs/agentes/pendencias-dono.md`). Não espere a investigação acabar para avisar.
3. **P3/P4**: registrar no mural e seguir a investigação; o dono vê no resumo do
   dia.
4. Aviso automático de alertas do sistema usa `public.alert_configurations`
   (tipo de alerta → canal → responsável). **Sem responsável cadastrado o alerta
   não chega a ninguém** — verificar a cada incidente e cadastrar em Configurações
   de Alertas (item 773).
5. Incidente com dado pessoal (LGPD): aviso ao dono na hora, sem expor dado de
   cliente em mural, chat ou log.

## 4. Durante o incidente

- **Primeiro conter, depois entender.** Contorno rápido (desligar a rotina
  problemática, corrigir o destino do alerta, reenviar o que falhou) antes de
  buscar a causa raiz.
- Registrar horário de cada passo (detecção, contenção, normalização).
- Nada de `db reset`, `db push`, DDL direto em produção ou script com
  `service_role` para "testar" — `docs/agentes/banco.md` e regra 8 do Fluxo Git.
- Correção de código: branch nova a partir da `main` atualizada, PR com a causa e
  a evidência (log, query, request), CI verde antes de mergear.
- **Nunca** fechar o incidente dizendo "deveria funcionar": só encerra com
  evidência real (log, query ou request).

## 5. Encerramento e post-mortem

Abrir post-mortem para todo incidente **P1 ou P2**. Post-mortem não é culpa de
ninguém: é para o problema não repetir. Prazo: até 2 dias úteis após a
normalização. Fica em `docs/incidentes/AAAA-MM-DD-<slug>.md`.

Modelo:

```markdown
# Incidente AAAA-MM-DD — <título curto>

- **Severidade:** P1
- **Status:** normalizado (ou em andamento)
- **Início / detecção / normalização:** HH:MM / HH:MM / HH:MM (UTC-3)
- **Quem atendeu:** (pessoa ou agente)

## O que aconteceu
Uma ou duas frases, sem jargão: o que o cliente ou o operador viu.

## Impacto
Quantos pedidos/entregas/usuários foram afetados, por quanto tempo, qual o
prejuízo de negócio (operação, cliente, custo).

## Causa raiz
O ponto exato do código/sistema que falhou (`arquivo:linha`), e por que existia.

## O que funcionou e o que falhou na resposta
O alerta chegou? A pessoa certa foi avisada em quanto tempo? O contorno funcionou?

## Lições e ações
| Ação | Responsável | Prazo | Situação |
| --- | --- | --- | --- |
| (ex.: item da auditoria, PR, configuração de alerta) | | | |

## Evidência
Log, query, número da PR, link do alerta.
```

## 6. Referências

- Runbooks: `docs/RUNBOOK_LALAMOVE.md`, `docs/RUNBOOK_MAPBOX.md`,
  `docs/RUNBOOK_GOOGLE_MAPS.md`, `docs/TROUBLESHOOTING.md`,
  `docs/LOGGING_AND_HEALTH.md`, `docs/QUEUE_SYSTEM.md`.
- Decisões que dependem do dono: `docs/agentes/pendencias-dono.md`.
- Segurança e LGPD: `docs/SECURITY.md`, `docs/LGPD_SISTEMA.md`,
  `docs/LGPD_MENSAGERIA.md`.
- Auditoria de itens em aberto:
  `docs/auditorias/orfaos-e-pendencias-2026-12-14/itens.csv` (item 111).