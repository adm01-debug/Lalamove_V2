# 📊 Logging & Health Checks

Documentação completa do sistema de logging estruturado e monitoramento de saúde do sistema.

---

## 📋 Índice

1. [Logger Aprimorado](#logger-aprimorado)
2. [Health Checks Expandidos](#health-checks-expandidos)
3. [Uso](#uso)
4. [Monitoramento](#monitoramento)
5. [Troubleshooting](#troubleshooting)

---

## 📝 Logger

O logger do front é `src/utils/logger.ts` — **34 linhas, sem dependências**. Não existe
`@/utils/logger-enhanced`, `PerformanceLogger`, `measurePerformance`, `LogMethod`, `withContext`,
`setLevel` nem `flush`: a versão anterior deste documento ensinava a importar todos eles.

### Comportamento real

| Ambiente | `log` / `info` / `debug` / `warn` | `error` |
|----------|-----------------------------------|---------|
| DEV | `console.*` | `console.error` |
| PROD | silencioso | **não imprime nada** e chama `captureError` (payload pode ter dado sensível) |

```typescript
import { logger } from '@/utils/logger';

logger.debug('Running system health check');           // só DEV
logger.warn('[ErrorMonitoring] falhou:', err);          // só DEV
logger.error('Falha ao salvar pedido', err, { orderId }); // DEV: console · PROD: monitoramento de erros
```

`logger.error(mensagem, erroOuContexto?, contexto?)`: em produção o erro vai para
`src/services/errorMonitoring.ts` → RPC `upsert_runtime_error` (tabela `runtime_error_logs`).

### Erros em produção (`runtime_error_logs`)

O monitoramento de erro do navegador é ligado em `src/main.tsx:38` (`initErrorMonitoring()`) e captura
`react-boundary`, `unhandled-error`, `unhandled-rejection`, `network`, `chunk-load` e chamadas manuais.

- Deduplicação por fingerprint com janela de 30 s (`errorMonitoring.ts`).
- O upsert é server-side (`upsert_runtime_error`): o contador `occurrence_count` sobe de forma atômica
  e o autor é sempre `auth.uid()`.
- Sem sessão autenticada o erro **não é enviado** (nada de gravar anônimo).
- A tela é `/error-monitoring` (`ErrorMonitoringPage.tsx`, `useErrorLogs` / `useErrorStats`,
  papel `manager`).

> `system_logs` **não existe em produção** e nenhum código a lê ou grava. Em banco recriado pelas
> migrations ela existe, com escrita só por `service_role` e leitura só de `admin`
> (`20261226161602`). Não use a tabela para acompanhar erro de front — use `runtime_error_logs` e a
> tela acima.

### Medição de performance

Não há helper de duração. O que existe de medição real:

- **Web Vitals** em produção: `src/components/performance/WebVitalsProducao.tsx` (painel `/performance`).
- **Telemetria de query**: `src/hooks/useQueryTelemetry.ts` -> `useQueryTelemetry({ severidade, janela })`, usada pela tela `/telemetria` (`admin`).
- **SLA**: `/slo` (`useSLOMetrics`).

Para medir um trecho pontual, use `performance.now()` em volta da operação e registre com `logger.debug`.

---

## 🏥 Health Checks Expandidos

### Componentes Monitorados

`src/hooks/healthChecks.ts` sonda 10 componentes em paralelo (`useSystemHealthExpanded`):

| Componente | Sonda | Como mede |
|------------|-------|-----------|
| Frontend | local | sempre `ok` (se a tela renderizou, o front está vivo) |
| Database | `checkDatabase` | `select id from drivers limit 1` |
| Edge Functions | `checkEdgeFunctions` | `invoke('get-mapbox-token', { healthCheck: true })` |
| Realtime | `checkRealtime` | canais do Supabase com estado `joined` |
| Cache | `checkCache` | tabelas + `cache_status` (views vencidas) |
| Queue | `checkQueue` | `webhook_events` não processados e `job_queue` pendentes |
| Lalamove / Evolution / Mapbox | `checkExternalAPI` | edge `check-external-api` (secret fica no servidor) |

Sondas que gastam requisito de terceiro passam por `comCacheDeSonda` (FE-093); banco e realtime rodam
em todo ciclo.

### Uso

```typescript
import { useSystemHealthExpanded } from '@/hooks/useSystemHealthExpanded';

function HealthDashboard() {
  const { data: health, isLoading, isFetching, refetch } = useSystemHealthExpanded();

  if (isLoading) return <Loader />;

  return (
    <div>
      <h1>Overall Status: {health.overall}</h1>
      <p>Database: {health.database.status} · {health.database.latency}ms</p>
      <p>Lalamove: {health.externalAPIs.lalamove.status}</p>
    </div>
  );
}
```

O argumento é o **intervalo de atualização em ms** (padrão `60000`). A tela `/system-health`
(`SystemHealthPage.tsx`) usa esse hook e o `useSLOMetrics('24h')`.

---

### Status Types

```typescript
type HealthStatus = 'ok' | 'degraded' | 'down' | 'unknown';

// ok       - Funcionando normalmente
// degraded - Funcionando com performance reduzida
// down     - Não está respondendo
// unknown  - Não foi possível verificar
```

---

### Thresholds de Latência

| Componente | OK | Degraded | Down |
|------------|------|----------|------|
| **Database** | latência ≤ 1000ms | > 1000ms | erro na consulta |
| **Edge Functions** | latência ≤ 2000ms | > 2000ms | erro na invocação |
| **Realtime** | ≥ 1 canal `joined` | nenhum canal conectado | exceção |
| **Cache** | views frescas | tabelas inacessíveis ou view vencida | exceção |
| **Queue** | sem acúmulo | acúmulo acima do limite | exceção |
| **External APIs** | `ok` devolvido pela edge | `degraded` | `down`/erro (timeout fica no lado da edge) |

---

### Overall Status Logic

```typescript
// down - Se Database ou Edge Functions estão down
if (database === 'down' || edgeFunctions === 'down') {
  overall = 'down';
}

// degraded - Se algum componente está degraded ou down (não crítico)
else if (anyComponent === 'degraded' || anyNonCritical === 'down') {
  overall = 'degraded';
}

// ok - Todos componentes estão ok
else {
  overall = 'ok';
}
```

---

### Health Check de APIs Externas

Para proteger API keys, os checks de APIs externas são feitos via Edge Function:

```typescript
// Frontend (seguro): nenhuma secret sai do servidor
const lalamove = await checkLalamoveAPI();   // healthChecks.ts:195

// Por dentro (healthChecks.ts:184):
const { data } = await supabase.functions.invoke('check-external-api', {
  body: { service: 'lalamove' },             // 'lalamove' | 'evolution' | 'mapbox' (o nome legado 'bitrix24' ainda responde à sonda dos espelhos do Singu)
});

// A edge check-external-api faz a chamada com as secrets do projeto
// e devolve { status: 'ok' | 'degraded' | 'down' | 'unknown', message, latency }.
```

---

## 📊 Monitoramento

### Dashboard (`/system-health`)

**Visualização:**
- 🟢 Overall system status (ok/degraded/down)
- 📊 Core components (4 cards)
- 🔧 Backend systems (2 cards)
- 🌐 External APIs (4 cards)
- 📈 Latency de cada componente
- 🕐 Timestamp do último check

**Auto-refresh:** a cada 60 segundos (padrão do `useSystemHealthExpanded`); `/system-health-expanded`
redireciona para `/system-health` (`App.tsx:199`).

---

### Queries SQL Úteis

**Erros por origem e severidade (últimas 24h):**
```sql
SELECT source, severity,
       COUNT(*) AS tipos,
       SUM(occurrence_count) AS ocorrencias,
       MAX(last_seen_at) AS ultima_vez
FROM runtime_error_logs
WHERE last_seen_at > NOW() - INTERVAL '24 hours'
GROUP BY source, severity
ORDER BY ocorrencias DESC;
```

**Erros não resolvidos mais frequentes:**
```sql
SELECT error_name, error_message, occurrence_count, last_seen_at
FROM runtime_error_logs
WHERE resolved = false
ORDER BY occurrence_count DESC
LIMIT 20;
```

**Churn da fila (últimos 7 dias):**
```sql
SELECT status, COUNT(*)
FROM job_queue
WHERE created_at > NOW() - INTERVAL '7 days'
GROUP BY status;
```

---

## 🔧 Troubleshooting

### Problema: erro do navegador não aparece na tela `/error-monitoring`

**Verificar:**
1. O usuário está **autenticado**? Sem sessão o erro é descartado de propósito (`sendError`).
2. É a mesma falha repetida em menos de 30 s? O fingerprint deduplica.
3. A RPC respondeu? `SELECT * FROM upsert_runtime_error(...)` só é chamada com sessão; falha vira
   `logger.warn('[ErrorMonitoring] upsert_runtime_error falhou: ...')` no console do DEV.
4. Seu papel é `manager` ou `admin`? A policy de SELECT de `runtime_error_logs` só libera os dois.

---

### Problema: health check reportando "down" incorretamente

**Database:**
```sql
SELECT id FROM drivers LIMIT 1;
EXPLAIN ANALYZE SELECT id FROM drivers LIMIT 1;
```

**Edge Functions:**
```bash
curl -X POST https://xxx.supabase.co/functions/v1/get-mapbox-token \
  -H "Authorization: Bearer xxx" -d '{"healthCheck": true}'
```

**External APIs:** o detalhe vem da edge `check-external-api` (logs da função no painel do Supabase).
Não há secret no navegador para conferir.

---

### Problema: erro não chega ao banco

`logger.error` em produção chama `captureError`; em DEV ele só escreve no console. Para testar a
gravação, force pelo monitoramento, com sessão ativa:

```typescript
import { captureError } from '@/services/errorMonitoring';
captureError(new Error('Teste manual'), { source: 'manual', severity: 'critical' });
```

---

## 🚀 Melhores Práticas

### Logging

**✅ BOM:**
```typescript
logger.error('Driver evaluation failed', err, { driverId: '123' });
```

**❌ RUIM (vai para o console em produção e vaza dado):**
```typescript
console.error('Driver 123 evaluated with score 4.5', err);
```

**❌ RUIM (não existe):**
```typescript
import { logger } from '@/utils/logger-enhanced'; // módulo inexistente
```

---

### Medição

**✅ BOM (o que já existe):**
```typescript
const { data } = useQueryTelemetry({ severidade: 'slow' });
```

**❌ RUIM (helper inexistente):**
```typescript
await measurePerformance('calculateRisk', async () => calculateRisk(driverId));
```

---

### Health Checks

**✅ BOM:**
```typescript
const { data } = useSystemHealthExpanded(60000);   // intervalo em ms
```

**❌ RUIM:**
```typescript
// sonda de terceiro em loop sem cache (gasta requisito da API)
```

---

## 📈 Métricas

### Monitoramento de erros

- **Deduplicação:** fingerprint (nome + mensagem + 3 primeiras linhas da pilha), janela de 30 s
- **Contador:** `occurrence_count` incrementado pela RPC, não pelo cliente
- **Truncamento:** pilha e component stack em 4000 caracteres
- **Versão do app:** vem de `__APP_VERSION__` (define do Vite em `package.json`)

### Health Checks

- **Intervalo padrão:** 60 segundos
- **Componentes:** 10 (4 core, 2 de backend, 4 APIs externas)
- **Cache de sonda:** as de terceiro passam por `comCacheDeSonda` (FE-093)
- **Timeout de API externa:** definido na edge `check-external-api`

---

**Versão:** 2.0.0  
**Última atualização:** 19 de dezembro de 2026
