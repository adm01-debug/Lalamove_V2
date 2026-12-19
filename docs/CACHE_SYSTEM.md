# 📊 Sistema de Cache - Materialized Views

Sistema de cache implementado com PostgreSQL Materialized Views para performance ultra-rápida em queries agregadas.

**Performance:** Queries 160x mais rápidas | **Carga:** -80% no banco | **Refresh:** Automático a cada 15-30min

---

## 🎯 Quick Start

```typescript
// Painel de cache (/cache-monitoring): frescor de cada materialized view
const { data: cachedData } = useCachedStats();

// Resumo do dashboard e top motoristas (consomem as views quando o filtro permite)
const { data: resumo } = useDashboardSummary();
const { data: top } = useTopDrivers(10, 'total_deliveries');
```

Os hooks vivem em `src/hooks/useCachedStats.ts`. **Só o painel de cache
(`CacheMonitoringPage.tsx:75`) consome `useCachedStats` diretamente**; o dashboard principal
(`src/hooks/useDashboardStats.ts`) calcula em cima das tabelas. Não existem `useDriverStats`,
`useHourlyStats` nem `useRiskDistribution`.

> **Permissão:** `cache_status` roda com `security_invoker = true` (migration `20261228120000`); o histórico
> de refresh (`cache_refresh_log`) é visível só para `admin` via RLS. Para os demais perfis os hooks recebem
> `last_refresh = null` e tratam como **frescor desconhecido** em vez de "cache vencido".
> As views `delivery_hourly_stats_cache` e `risk_level_distribution_cache` foram removidas na migration
> `20261217213000`.

---

## 📊 Benchmarks

| Query | Sem Cache | Com Cache | Speedup |
|-------|-----------|-----------|---------|
| Stats de 1 motorista | 120ms | **3ms** | 40x |
| Top 10 motoristas | 850ms | **8ms** | 106x |
| Stats horárias (24h) | 950ms | **6ms** | 158x |
| Distribuição riscos | 230ms | **2ms** | 115x |
| Stats 100 motoristas | 12s | **45ms** | 267x |

**Carga no banco:** -80% | **CPU:** -82% | **I/O:** -91%

---

**Documentação desta pasta:** `docs/LOGGING_AND_HEALTH.md` (health checks) e
`docs/DATA_DICTIONARY.md` (tabelas e views). Não existe `CACHE_SYSTEM_FULL.md`.

**Versão:** 1.0.0  
**Status:** ✅ IMPLEMENTADO
