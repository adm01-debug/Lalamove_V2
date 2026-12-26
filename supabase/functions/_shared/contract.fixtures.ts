// ============================================================================
// Fixtures de contrato — payloads por contrato usados pelos testes do Deno e,
// via `src/contracts/fixtures/contratos.json`, pelo Vitest do front.
//
// Ficam fora do `contract.test.ts` porque um modulo de teste nao pode ser
// importado por script (`Deno.test` fora de contexto de teste). O JSON e gerado
// a partir daqui por `scripts/contratos/gerar-fixtures.ts`.
// ============================================================================

import type { ContractName } from "./schemas.ts";

// ── Fixtures: payloads válidos mínimos por contrato ───────────────────────────

export const VALID_PAYLOADS: Record<ContractName, Record<string, unknown>> = {
  "geo-admin": { action: "rotate-mapbox-token", dry_run: true },
  "login-guard": { action: "check", email: "user@example.com" },
  "web-vitals": {
    name: "LCP",
    value: 2100.5,
    rating: "good",
    id: "v5-1",
    page: "/orders",
  },
  "lalamove-webhook": { event: "ORDER_STATUS_CHANGED", orderId: "ORD-1" },
  "evaluate-driver": { driverId: "DRV-1" },
  "send-notification": {
    alert_id: "a1",
    type: "STOP",
    severity: "WARNING",
    title: "t",
    message: "m",
  },
  "new-device-alert": {
    userId: "u1",
    userEmail: "user@example.com",
    deviceFingerprint: "fp",
    ipAddress: "1.2.3.4",
    userAgent: "UA",
  },
  "passkey-login": {
    action: "login",
    credentialId: "cred",
    clientDataJSON: "eyJ0eXBlIjoid2ViYXV0aG4uZ2V0In0",
    authenticatorData: "AAAA",
    signature: "AAA",
  },
  "passkey-register": {
    action: "register",
    credentialId: "cred",
    clientDataJSON: "eyJ0eXBlIjoid2ViYXV0aG4uY3JlYXRlIn0",
    attestationObject: "o2NmbXRkbm9uZQ",
  },
  "route-analyzer": { action: "analyze-routes" },
  "check-external-api": { service: "lalamove" },
  "test-notification": { channel: "email", alertType: "STOP" },
  "geo-gateway": { action: "provider-status" },
  // Contratos de corpo opcional: a Edge Function não lê a entrada, então `{}`
  // é o payload mínimo válido (ver OPTIONAL_BODY_CONTRACTS em schemas.ts).
  "check-driver-alerts": {},
  "escalate-alerts": {},
  "get-mapbox-token": {},
  "lalamove-token-refresh": {},
  "dp-sync": {},
  "singu-sync": {},
  "mfa-session-log": {},
  "telemetry-csp-report": {
    "csp-report": {
      "violated-directive": "script-src",
      "document-uri": "https://app.example.com/orders?id=1",
      "blocked-uri": "https://cdn.exemplo.com/x.js",
    },
  },
  "simulate-driver-movement": {},
  "llm-wh": {
    eventType: "ORDER_STATUS_CHANGED",
    eventId: "evt-1",
    data: { order: { orderId: "ORD-1", status: "ON_GOING" } },
  },
  "sms-callback": {
    type: "sms.status",
    data: { id: "dlr-1", status: "entregue", receiver: "5511999999999" },
  },
  "zapp-callback": {
    event: "message.status",
    message_id: "zapp-1",
    status: "delivered",
    occurred_at: "2026-12-25T12:00:00Z",
    sequence: 7,
  },
  "external-companies": { action: "stats" },
  "external-db-bridge": { operation: "select", table: "drivers" },
  "lalamove-gateway": { action: "cities" },
  "mcp-query": { operation: "list_tables" },
  "job-worker": {
    jobId: "9c1f6e2a-3b4d-4e5f-8a9b-0c1d2e3f4a5b",
    type: "lalamove_sync",
    payload: {},
  },
  // `action` pode chegar pela query: o payload validado é o input MESCLADO.
  "lalamove-api": { action: "fetch-order", orderId: "1234567890" },
  "lalamove-uapi": { action: "list-orders", limit: 20, last_id: "" },
  "send-manual-message": {
    order_id: "3f2b6d1e-0c4a-4d7a-9a1e-2b7c5d8e9f10",
    text: "Portao 2 fechado, use a entrada de tras.",
  },
  "password-reset-request": { email: "motorista@example.com" },
};

/** Caso de falha por contrato: payload + campo que deve aparecer em `error.fields`. */
export interface FieldCase {
  payload: unknown;
  field: string;
}

/** TIPO INCORRETO (número onde se espera string, enum inválido, etc.).
 * Exportado: o teste de integração I/O usa a MESMA fixture, para que um caso
 * novo no registro não precise ser escrito duas vezes (e não divirja). */
export const WRONG_TYPE: Record<ContractName, FieldCase> = {
  "geo-admin": { payload: { action: "rotate-mapbox-token", note: 42 }, field: "note" },
  "login-guard": { payload: { action: "check", email: 42 }, field: "email" },
  "web-vitals": {
    payload: { ...VALID_PAYLOADS["web-vitals"], value: "2100" },
    field: "value",
  },
  "lalamove-webhook": { payload: { event: 123 }, field: "event" },
  "evaluate-driver": {
    payload: { driverId: "d1", rating: "cinco" },
    field: "rating",
  },
  "send-notification": {
    payload: { ...VALID_PAYLOADS["send-notification"], severity: "FATAL" },
    field: "severity",
  },
  "new-device-alert": {
    payload: { ...VALID_PAYLOADS["new-device-alert"], userEmail: 42 },
    field: "userEmail",
  },
  "passkey-login": { payload: { action: 123 }, field: "action" },
  "passkey-register": { payload: { action: 123 }, field: "action" },
  "route-analyzer": { payload: { action: 123 }, field: "action" },
  "check-external-api": { payload: { service: 123 }, field: "service" },
  "test-notification": {
    payload: { channel: "pombo-correio", alertType: "STOP" },
    field: "channel",
  },
  "geo-gateway": {
    payload: { action: "place-details", place_id: 123 },
    field: "place_id",
  },
  "check-driver-alerts": { payload: { time: 123 }, field: "time" },
  "escalate-alerts": { payload: { time: 123 }, field: "time" },
  "dp-sync": { payload: { time: 123 }, field: "time" },
  "singu-sync": { payload: { time: 123 }, field: "time" },
  "mfa-session-log": { payload: { time: 123 }, field: "time" },
  "telemetry-csp-report": {
    payload: { "csp-report": "script-src" },
    field: "csp-report",
  },
  "get-mapbox-token": {
    payload: { healthCheck: "true" },
    field: "healthCheck",
  },
  "lalamove-token-refresh": { payload: { time: 123 }, field: "time" },
  "simulate-driver-movement": { payload: { cursor: "1" }, field: "cursor" },
  "llm-wh": { payload: { event: 123 }, field: "event" },
  "sms-callback": { payload: { type: 123 }, field: "type" },
  "zapp-callback": {
    payload: { event: "message.status", sequence: "sete" },
    field: "sequence",
  },
  "external-companies": {
    payload: { action: "list", table: "companies", limit: "cinquenta" },
    field: "limit",
  },
  "external-db-bridge": {
    payload: { operation: "select", table: "drivers", limit: "50" },
    field: "limit",
  },
  "lalamove-gateway": { payload: { action: 123 }, field: "action" },
  "mcp-query": { payload: { operation: 123 }, field: "operation" },
  "job-worker": {
    payload: { jobId: 123, type: "webhook", payload: {} },
    field: "jobId",
  },
  "lalamove-api": {
    payload: { action: "fetch-orders-bulk", orderIds: "1234567890" },
    field: "orderIds",
  },
  "lalamove-uapi": {
    payload: { action: "list-orders", limit: "20" },
    field: "limit",
  },
  "send-manual-message": {
    payload: { ...VALID_PAYLOADS["send-manual-message"], order_id: 42 },
    field: "order_id",
  },
  "password-reset-request": {
    payload: { email: 42 },
    field: "email",
  },
};

/**
 * VALOR VAZIO (string vazia, `null` em campo não-nulável, zero onde se exige
 * positivo). `null` quando o contrato não tem campo cujo vazio seja inválido.
 */
export const EMPTY_VALUE: Record<ContractName, FieldCase | null> = {
  "geo-admin": { payload: { action: "revoke-mapbox-token", token_id: "" }, field: "token_id" },
  "login-guard": { payload: { action: "check", email: "" }, field: "email" },
  "web-vitals": {
    payload: { ...VALID_PAYLOADS["web-vitals"], page: "" },
    field: "page",
  },
  "lalamove-webhook": { payload: { event: "" }, field: "event" },
  "evaluate-driver": { payload: { driverId: "" }, field: "driverId" },
  "send-notification": {
    payload: { ...VALID_PAYLOADS["send-notification"], title: "" },
    field: "title",
  },
  "new-device-alert": {
    payload: { ...VALID_PAYLOADS["new-device-alert"], userEmail: "" },
    field: "userEmail",
  },
  "passkey-login": { payload: { action: "" }, field: "action" },
  "passkey-register": { payload: { action: "" }, field: "action" },
  "route-analyzer": { payload: { action: "" }, field: "action" },
  "check-external-api": { payload: { service: "" }, field: "service" },
  "test-notification": {
    payload: { channel: "", alertType: "STOP" },
    field: "channel",
  },
  "geo-gateway": {
    payload: { action: "place-details", place_id: "" },
    field: "place_id",
  },
  // Contratos de corpo opcional não leem campo nenhum: `null` em campo tipado
  // é o único "vazio" que o contrato rejeita.
  "check-driver-alerts": { payload: { time: 123 }, field: "time" },
  "escalate-alerts": { payload: { time: 123 }, field: "time" },
  "dp-sync": { payload: { time: 123 }, field: "time" },
  "singu-sync": { payload: { time: 123 }, field: "time" },
  "mfa-session-log": { payload: { time: 123 }, field: "time" },
  // String vazia onde se espera o objeto do relatório.
  "telemetry-csp-report": { payload: { "csp-report": "" }, field: "csp-report" },
  "get-mapbox-token": { payload: { healthCheck: null }, field: "healthCheck" },
  "lalamove-token-refresh": { payload: { time: 123 }, field: "time" },
  "simulate-driver-movement": { payload: { steps: 0 }, field: "steps" },
  "llm-wh": { payload: { event: "" }, field: "event" },
  "sms-callback": { payload: { type: "" }, field: "type" },
  "zapp-callback": { payload: { event: "" }, field: "event" },
  "external-companies": {
    payload: { action: "get", table: "companies", id: "" },
    field: "id",
  },
  "external-db-bridge": {
    payload: { operation: "select", table: "" },
    field: "table",
  },
  "lalamove-gateway": { payload: { action: "   " }, field: "action" },
  "mcp-query": { payload: { operation: "" }, field: "operation" },
  "job-worker": {
    payload: { jobId: "", type: "webhook", payload: {} },
    field: "jobId",
  },
  "lalamove-api": {
    payload: { action: "fetch-order", orderId: "" },
    field: "orderId",
  },
  "lalamove-uapi": {
    payload: { action: "download-receipt", order_uuid: "" },
    field: "order_uuid",
  },
  "send-manual-message": {
    payload: { ...VALID_PAYLOADS["send-manual-message"], text: "   " },
    field: "text",
  },
  "password-reset-request": {
    payload: { email: "" },
    field: "email",
  },
};

