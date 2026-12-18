# Runbook — Integração Lalamove (v3 REST + UAPI)

> Etapa 29 do roteiro mestre. Procedimentos de plantão para as falhas mais
> prováveis da integração. Cada seção segue: **sintoma → diagnóstico → ação**.

## 0. Sinais que você deve olhar primeiro

| Sinal | Onde |
|---|---|
| **Coletor vivo** (ver §7) | `lalamove_uapi_snapshot` — `max(collected_at)` vs `expires_at` |
| Latência e erros por endpoint | `query_telemetry` (`operation = 'lalamove'`, `rpc_name` = ação) |
| Quota / rate limit | `lalamove_rate_limits` e a página **Quota Lalamove** |
| Alertas abertos | tabela `alerts`, `metadata->>'subtype'` |
| Correlação ponta a ponta | header `x-request-id` (gateway → proxy → log) |

Consulta rápida dos endpoints com pior saúde nas últimas 24 h:

```sql
select rpc_name as endpoint,
       count(*) as calls,
       count(*) filter (where severity = 'error') as errors,
       round(avg(duration_ms)) as avg_ms,
       max(duration_ms) as max_ms
from public.query_telemetry
where operation = 'lalamove'
  and created_at > now() - interval '24 hours'
group by 1
order by errors desc, avg_ms desc;
```

---

O painel **não** fala com o gateway da UAPI direto: ele lê o snapshot que o
coletor (`scripts/uapi-collector/`) grava em `lalamove_uapi_snapshot`. Coletor
parado explica carteira/extrato/cupons/frota vazios sem nenhum erro de gateway —
por isso o sinal acima vem primeiro. Manual do coletor:
`scripts/uapi-collector/README.md`.

---

## 1. Sessão UAPI expirada (`ret = 10007`)

**Sintoma.** Painéis de histórico/financeiro/cupons mostram “Sessão UAPI
expirada”; alerta `CRITICAL` com `subtype = LALAMOVE_AUTH_FAILURE`.

**Diagnóstico.**

```sql
select user_fid, is_active, token_obtained_at,
       round(extract(epoch from (now() - token_obtained_at)) / 3600, 1) as idade_h
from public.lalamove_uapi_sessions
where is_active = true;
```

O refresh automático dispara com `idade_h > 20`. Idade acima de 24 h significa
que a janela de refresh foi perdida.

**Ação.** A renovação **não** acontece dentro da edge: o gateway recusa chamada
server-side (`ret 10010 "Gateway signature error"`) e o token só é renovado
dentro de uma página de `web.lalamove.com` — quem faz isso é o **coletor**.

1. Rodar a ação `refresh-token` da função `lalamove-uapi`. Ela é uma **ponte**
   para o worker `lalamove-token-refresh` (e exige papel `admin`, porque força a
   renovação da única sessão e derruba o token de todos).
2. Ler `worker.reason` na resposta:
   - `collector_healthy` — o coletor está tocando a sessão, nada a fazer;
   - `no_refresh_token` — a sessão está com `refresh_token` vazio: só um login
     manual recupera (passo 3);
   - `expired` / `refresh_failed` — a janela passou; passo 3.
3. Login manual, na máquina que roda o coletor:

   ```bash
   node scripts/uapi-collector/collect.mjs --login
   ```

   Abre a janela do Chromium no perfil persistente
   (`~/.local/share/lalamove-uapi-collector/profile`, sobrescrevível por
   `UAPI_PROFILE_DIR`). O SMS é **humano** — o script espera até
   `UAPI_LOGIN_WAIT_MS` (15 min). Grava access + refresh em
   `lalamove_uapi_sessions` e no perfil.
4. Confirmar recuperação chamando `user-info` e reconciliar os alertas abertos.

---

## 2. Janela de refresh perdida (token > 24 h)

**Causa comum.** O coletor parou (Tarefa Agendada do Windows) ou perdeu o
login do perfil. `pg_cron` não renova token — o caminho é o coletor (§7).

**Diagnóstico.**

```sql
select max(collected_at) as ultima_coleta,
       now() - max(collected_at) as idade
from public.lalamove_uapi_snapshot;
```

Idade acima de 6 h (`SNAPSHOT_TTL_HOURS`) significa snapshot vencido; acima de
24 h a janela de refresh foi perdida.

**Ação.** Religar a tarefa (§7), garantir um ciclo verde no log e só então
liberar novas criações de pedido — pedidos criados sem sessão válida ficam
órfãos entre o nosso banco e a Lalamove.

---

## 3. WAF Argus bloqueando o proxy

**Sintoma.** Gateway devolve `502 Proxy error` com corpo HTML ou vazio; a
telemetria mostra `severity = 'error'` concentrada em **todas** as ações, não em
uma só.

**Diagnóstico.** Chamada direta ao proxy unificado com `x-request-id` novo. Se o
corpo não for JSON, é bloqueio de borda (Argus), não erro de negócio.

**Ação.**
1. Não repetir em loop — o WAF endurece o bloqueio com o volume.
2. **Não** existe proxy de reserva pronto. O gateway usa dois alvos distintos
   (`supabase/functions/lalamove-gateway/index.ts:39-41`):
   `unified` → `LALAMOVE_UNIFIED_PROXY_URL` (v3 REST) e `uapi` →
   `LALAMOVE_UAPI_PROXY_URL` (portal). Trocar de alvo **não** contorna o
   bloqueio: são endpoints diferentes da Lalamove. O que resolve é subir outra
   instância do proxy do mesmo alvo e apontar o secret para ela.
3. Abrir chamado com o `request_id` e o horário exato do primeiro 502.

---

## 4. Cotação expirada (`ERR_QUOTATION_EXPIRED`)

A cotação vive **5 minutos**. Se o operador demora entre cotar e confirmar, a
criação falha.

**Ação.** Recotar automaticamente e reapresentar o preço antes de confirmar —
nunca reenviar o `quotationId` antigo.

---

## 5. Webhook com assinatura inválida / replay

**Sintoma.** Alerta `WEBHOOK_SIGNATURE_INVALID` (CRITICAL) ou
`WEBHOOK_REPLAY_REJECTED` (WARNING).

**Ação.**
- Assinatura inválida: `LALAMOVE_API_SECRET` está dessincronizado do provedor —
  não desabilite a validação HMAC como paliativo.
- Replay rejeitado: geralmente clock skew. Verifique o relógio do emissor antes
  de alargar a janela.

**Relógio das nossas edges (item 195).** A assinatura HMAC v3 leva o horário
local. Se o relógio da edge estiver mais de 30 s fora do relógio da Lalamove, a
API recusa como se a chave estivesse inválida. Nesse caso o alerta sai com o
subtipo `LALAMOVE_CLOCK_SKEW` (não `LALAMOVE_AUTH_FAILURE`) e a mensagem diz a
direção e quantos segundos. Ação: sincronizar o relógio do ambiente e só depois
suspeitar da chave. Sem `Date` na resposta, o diagnóstico não afirma nada.

---

## 6. Pico de `ERR_*` em um único endpoint

**Diagnóstico.** A consulta da seção 0 isola `rpc_name`. Um pico restrito a
`quotation` costuma ser payload inválido (serviço/special request fora do
catálogo BR), não indisponibilidade.

**Ação.** Validar contra `src/lib/lalamoveCatalog.ts`; se a Lalamove mudou o
catálogo, atualizar o catálogo canônico **e** o teste de contrato.

---

## 7. Coletor parado / snapshot vencido

O coletor é a peça central: sem ciclo verde, carteira, extrato, cupons e frota
param (a edge só serve snapshot com `expires_at` no futuro) e a renovação de
token deixa de existir. Manual completo: `scripts/uapi-collector/README.md`.

**Sintoma.** Painéis de UAPI vazios ou "sem dados"; alerta CRITICAL aberto pelo
próprio coletor quando um ciclo não grava nada; `idade` do snapshot crescendo.

**Diagnóstico (Windows, na máquina do coletor).**

```powershell
Get-ScheduledTask -TaskName LalamoveUapiCollector | Select-Object State
Get-Content "$env:USERPROFILE\.local\share\lalamove-uapi-collector\collector.log" -Tail 40
```

O log de cada ciclo imprime `gravados (N): ...` e, quando falha, `falhas (...)`.

**Ação.**
1. `State` diferente de `Ready`/`Running` → religar a tarefa. A tarefa **precisa**
   rodar na bateria (`DisallowStartIfOnBatteries=false`); com o padrão do Windows
   ela para em silêncio no notebook e o painel envelhece sem avisar.
2. Log com `falhas` de login/perfil → seção 1, passo 3 (`--login`).
3. Um ciclo manual para confirmar antes de considerar resolvido:

   ```bash
   node scripts/uapi-collector/collect.mjs
   ```

4. Conferir que a coleta chegou ao banco:

   ```sql
   select count(*), max(occurred_at_local) from public.lalamove_uapi_statement_item;
   ```

   A contagem deve ficar perto de `páginas coletadas × 20` e o maior
   `occurred_at_local` deve ser o lançamento mais novo.

---

## 8. Escalonamento

1. 0–15 min: plantão de operações (alerta multi-canal já dispara).
2. 15–60 min: engenharia de integração (este runbook).
3. > 60 min ou perda financeira: suporte corporativo Lalamove com a lista de
   `x-request-id` afetados.
