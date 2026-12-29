# 📡 Webhook Handler - Lalamove Guardian

**Versão:** 1.5.0  
**Última atualização:** 25 de dezembro de 2025

## Configuração

### URL do Webhook
```
https://[project-ref].supabase.co/functions/v1/lalamove-webhook
```

### Eventos Registrados
- `ORDER_STATUS_CHANGED`
- `DRIVER_ASSIGNED` ⭐ (Trigger evaluate-driver)
- `DRIVER_LOCATION_UPDATE`
- `POD_UPLOADED`

## Validação HMAC

```typescript
const signature = crypto
  .createHmac('sha256', LALAMOVE_SECRET)
  .update(JSON.stringify(requestBody))
  .digest('hex');

if (signature !== headers['x-lalamove-signature']) {
  return new Response('Unauthorized', { status: 401 });
}
```

> **Correção de 2026-12-17 (item 837):** o exemplo acima está **incompleto e engana**.
>
> No handler real (`supabase/functions/lalamove-webhook/index.ts:269-290`) o formato da Lalamove v3 manda a
> assinatura **no corpo** da requisição, não só no header. A validação é feita por
> `validateHmacSignature` e `validateLalamoveV3Signature`, ambas em
> `supabase/functions/lalamove-webhook/security.ts` — **não** em `_shared/security.ts`, que não existe.
> A falha é classificada por `classifySignatureFailure` (assinatura ausente, inválida, segredo estranho) e
> auditada. Quando a assinatura falta, o evento só é aceito se o `eventId` bater com um já conhecido
> (janela de 24 h) — nunca por header isolado. Leia esse trecho antes de portar o exemplo acima.

## Rate Limiting

- **Limite:** 100 requests/min por IP
- **Bloqueio:** 5 minutos se exceder
- **IPs confiáveis:** Whitelist AWS Singapore

```typescript
// Trusted IPs (Lalamove AWS)
const trustedIPs = [
  '52.76.0.0/16',
  '54.251.0.0/16',
  '13.228.0.0/16',
  '18.136.0.0/16'
];
```

## Processamento por Evento

### DRIVER_ASSIGNED

**Payload:**
```json
{
  "eventType": "DRIVER_ASSIGNED",
  "orderId": "ORDER123",
  "driverId": "DRIVER456",
  "driverName": "João Silva",
  "timestamp": "2025-12-25T10:00:00Z"
}
```

**Ações:**
1. Criar/atualizar driver
2. Vincular order
3. **Disparar evaluate-driver**
4. Broadcast via Realtime

### DRIVER_LOCATION_UPDATE

**Payload:**
```json
{
  "eventType": "DRIVER_LOCATION_UPDATE",
  "orderId": "ORDER123",
  "latitude": -23.5489,
  "longitude": -46.6388,
  "speed": 35.5,
  "heading": 180
}
```

**Ações:**
1. Update active_tracking
2. Insert driver_locations (histórico)
3. Verificar desvio de rota (>1km)
4. Verificar parada prolongada (>10min)
5. Disparar alertas se necessário

### ORDER_STATUS_CHANGED

**Ações:**
1. Update lalamove_orders
2. Insert status_history
3. Publica o evento na malha (`corrida.status`) — o Bitrix24 foi desligado

## Monitoramento

**Logs:**
```typescript
console.log({
  event: 'webhook_received',
  type: payload.eventType,
  orderId: payload.orderId,
  processed: true,
  timestamp: new Date()
});
```

**Métricas:**
- Total webhooks/dia
- Taxa de erro
- Latência média
- Eventos por tipo

## Troubleshooting

**Webhook não processa:**

1. Verificar logs:
```bash
supabase functions logs lalamove-webhook --tail
```

2. Verificar signature:
```sql
SELECT * FROM webhook_events 
WHERE created_at > NOW() - INTERVAL '1 hour'
ORDER BY created_at DESC;
```

3. Testar manualmente:
```bash
curl -X POST https://[project].supabase.co/functions/v1/lalamove-webhook \
  -H "Content-Type: application/json" \
  -d '{"eventType":"DRIVER_ASSIGNED","orderId":"TEST"}'
```

---

**Mantido por:** DevOps Team
