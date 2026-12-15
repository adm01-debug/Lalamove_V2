import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { AUTH_FAILURE_LABEL, isAuthFailureStatus } from "./authFailure.ts";

// Item 808 (cenario A3): chave v3 revogada tem de ser credencial, nao queda.
Deno.test("401/403 sao credencial recusada", () => {
  assertEquals(isAuthFailureStatus(401, ""), true);
  assertEquals(isAuthFailureStatus(403, "Forbidden"), true);
});

Deno.test("502 so conta como credencial quando o corpo confirma", () => {
  assertEquals(
    isAuthFailureStatus(502, '{"errors":[{"id":"ERR_AUTH","message":"invalid signature"}]}'),
    true,
  );
  assertEquals(isAuthFailureStatus(502, "Bad Gateway"), false);
  assertEquals(isAuthFailureStatus(502, "<html><body>502</body></html>"), false);
});

Deno.test("queda real, limite e erro de cliente nao viram credencial", () => {
  assertEquals(isAuthFailureStatus(503, ""), false);
  assertEquals(isAuthFailureStatus(504, ""), false);
  assertEquals(isAuthFailureStatus(500, ""), false);
  assertEquals(isAuthFailureStatus(429, ""), false);
  assertEquals(isAuthFailureStatus(400, '{"errors":[{"id":"ERR_INVALID"}]}'), false);
});

Deno.test("rotulo publico manda renovar a chave", () => {
  assertEquals(/renove a chave/i.test(AUTH_FAILURE_LABEL), true);
});

// Guarda de fonte: a edge de pedido precisa usar a classificacao e parar antes
// do retry, senao 502 por chave revogada continua sendo re-tentado (item 802).
Deno.test("lalamove-api classifica credencial e nao re-tenta", async () => {
  const src = await Deno.readTextFile(new URL("./index.ts", import.meta.url));
  assertEquals(src.includes("from './authFailure.ts'"), true);

  // A ordem importa: a classificacao tem de estar dentro do bloco de falha e
  // antes do retry, senao 502 por chave revogada segue sendo re-tentado.
  const inicioFalha = src.indexOf("if (!response.ok) {");
  const fimBloco = src.indexOf("const data = responseText ? JSON.parse(responseText) : {};");
  assertEquals(inicioFalha > 0 && fimBloco > inicioFalha, true);
  const bloco = src.slice(inicioFalha, fimBloco);
  const posAuth = bloco.indexOf("isAuthFailureStatus(response.status, responseText)");
  const posRetry = bloco.indexOf("if (isRetryableStatus(response.status) && attempt < maxAttempts)");
  assertEquals(posAuth > 0 && posRetry > 0 && posAuth < posRetry, true);
});