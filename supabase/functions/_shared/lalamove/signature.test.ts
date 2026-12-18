// Fórmula da assinatura HMAC da API da Lalamove (Doc Section 1).
// Rodam in-memory (só WebCrypto local, sem rede). Executados no job
// contract-tests do CI (etapa 282).
import { assertEquals, assertNotEquals } from "https://deno.land/std@0.190.0/testing/asserts.ts";
import { encode } from "https://deno.land/std@0.190.0/encoding/hex.ts";
import {
  authorizationHeader,
  bodyForSignature,
  canonicalSignatureString,
  generateSignature,
} from "./signature.ts";

const SECRET = "test-secret-abc123";
const KEY = "test-key";
const TS = "1700000000000";

// Referência independente: monta a mesma string e assina com o std/hex.
async function referencia(method: string, path: string, ts: string, body: string) {
  const raw = `${ts}\r\n${method}\r\n${path}\r\n\r\n${body}`;
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw", enc.encode(SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"],
  );
  const buf = await crypto.subtle.sign("HMAC", key, enc.encode(raw));
  return new TextDecoder().decode(encode(new Uint8Array(buf)));
}

Deno.test("[HMAC API] string canônica tem os 4 campos e o \\r\\n\\r\\n literal", () => {
  assertEquals(
    canonicalSignatureString("POST", "/v3/orders", TS, '{"a":1}'),
    "1700000000000\r\nPOST\r\n/v3/orders\r\n\r\n{\"a\":1}",
  );
});

Deno.test("[HMAC API] GET/DELETE vão com corpo vazio, mas o \\r\\n\\r\\n permanece", () => {
  assertEquals(bodyForSignature(undefined), "");
  assertEquals(bodyForSignature(null), "");
  assertEquals(
    canonicalSignatureString("GET", "/v3/orders/x", TS, bodyForSignature(undefined)),
    "1700000000000\r\nGET\r\n/v3/orders/x\r\n\r\n",
  );
});

Deno.test("[HMAC API] corpo é serializado igual ao que vai no fio (sem espaço)", () => {
  assertEquals(bodyForSignature({ a: 1, b: [2, 3] }), '{"a":1,"b":[2,3]}');
});

Deno.test("[HMAC API] assinatura bate com implementação de referência", async () => {
  const body = '{"orderId":"ORD-1"}';
  const esperado = await referencia("POST", "/v3/orders", TS, body);
  const obtido = await generateSignature(SECRET, "POST", "/v3/orders", TS, body);
  assertEquals(obtido, esperado);
  assertEquals(obtido.length, 64);
  assertEquals(obtido, obtido.toLowerCase());
});

Deno.test("[HMAC API] muda com método, rota, timestamp, corpo ou segredo", async () => {
  const base = await generateSignature(SECRET, "POST", "/v3/orders", TS, "{}");
  assertNotEquals(base, await generateSignature(SECRET, "GET", "/v3/orders", TS, "{}"));
  assertNotEquals(base, await generateSignature(SECRET, "POST", "/v3/orders/x", TS, "{}"));
  assertNotEquals(base, await generateSignature(SECRET, "POST", "/v3/orders", "1700000000001", "{}"));
  assertNotEquals(base, await generateSignature(SECRET, "POST", "/v3/orders", TS, '{"a":1}'));
  assertNotEquals(base, await generateSignature("outro-segredo", "POST", "/v3/orders", TS, "{}"));
});

Deno.test("[HMAC API] header de autorização monta hmac key:ts:sig", () => {
  assertEquals(
    authorizationHeader(KEY, TS, "abc"),
    "hmac test-key:1700000000000:abc",
  );
});
