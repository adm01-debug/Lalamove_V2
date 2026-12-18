/**
 * A-FE-26: o cadastro so vale com atestado coerente com o desafio emitido.
 *
 * Os tres casos que importam: atestado de outra cerimonia (desafio/origin/rpId
 * errados) tem que ser recusado; e atestado legítimo tem que devolver a chave
 * COSE para gravar. O "autenticador" e montado aqui com EC P-256 real.
 */
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { verifyRegistration } from "./verifyRegistration.ts";

const RP_ID = "localhost";
const ORIGIN = "http://localhost:3000";

function b64url(bytes: Uint8Array): string {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function sha256(bytes: Uint8Array): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", bytes as BufferSource));
}

/** CABECALHO CBOR de texto/mapa/bytes (tamanho <= 65535). */
function cborHead(major: number, len: number): number[] {
  if (len < 24) return [(major << 5) | len];
  if (len < 256) return [(major << 5) | 24, len];
  return [(major << 5) | 25, (len >> 8) & 0xff, len & 0xff];
}

function cborText(texto: string): number[] {
  const bytes = new TextEncoder().encode(texto);
  return [...cborHead(3, bytes.length), ...bytes];
}

function cborBytes(bytes: Uint8Array): number[] {
  return [...cborHead(2, bytes.length), ...bytes];
}

/** Inteiro CBOR (major 0 positivo, major 1 negativo) — rotulos COSE sao inteiros. */
function cborInt(n: number): number[] {
  if (n >= 0) return [...cborHead(0, n)];
  const v = -1 - n;
  return [...cborHead(1, v)];
}

function cborMapaInt(pares: Array<[number, number[]]>): number[] {
  const out = cborHead(5, pares.length);
  for (const [chave, valor] of pares) out.push(...cborInt(chave), ...valor);
  return out;
}

function cborMapa(pares: Array<[string, number[]]>): number[] {
  const out = cborHead(5, pares.length);
  for (const [chave, valor] of pares) out.push(...cborText(chave), ...valor);
  return out;
}

/** COSE_Key EC2 P-256 em formato CBOR (kty=2, alg=-7, crv=1). */
async function coseKey(): Promise<Uint8Array> {
  const par = await crypto.subtle.generateKey(
    { name: "ECDSA", namedCurve: "P-256" },
    true,
    ["sign", "verify"],
  );
  const jwk = await crypto.subtle.exportKey("jwk", par.publicKey);
  const fromB64 = (s: string) =>
    Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
  return new Uint8Array(
    cborMapaInt([
      [1, cborInt(2)], // kty: EC2
      [3, cborInt(-7)], // alg: ES256
      [-1, cborInt(1)], // crv: P-256
      [-2, cborBytes(fromB64(jwk.x!))],
      [-3, cborBytes(fromB64(jwk.y!))],
    ]),
  );
}

async function montarAtestado(opcoes: {
  challenge: string;
  origin?: string;
  rpId?: string;
  credencial?: Uint8Array;
  chaveRuim?: boolean;
}) {
  const credencial = opcoes.credencial ?? crypto.getRandomValues(new Uint8Array(16));
  const clientDataJSON = b64url(
    new TextEncoder().encode(
      JSON.stringify({
        type: "webauthn.create",
        challenge: opcoes.challenge,
        origin: opcoes.origin ?? ORIGIN,
      }),
    ),
  );

  const rpIdHash = await sha256(new TextEncoder().encode(opcoes.rpId ?? RP_ID));
  const authData = new Uint8Array(55 + credencial.length + (opcoes.chaveRuim ? 6 : 80));
  authData.set(rpIdHash, 0);
  authData[32] = 0x45; // UP | AT
  new DataView(authData.buffer).setUint16(53, credencial.length);
  authData.set(credencial, 55);
  const chave = opcoes.chaveRuim
    ? new Uint8Array([0xa5, 0x01, 0x02, 0x03, 0x04, 0x05])
    : await coseKey();
  authData.set(chave.subarray(0, authData.length - 55 - credencial.length), 55 + credencial.length);

  const recortado = authData.subarray(0, 55 + credencial.length + chave.length);
  const attestationObject = b64url(
    new Uint8Array(cborMapa([["fmt", cborText("none")], ["authData", cborBytes(recortado)]])),
  );

  return { credentialId: b64url(credencial), clientDataJSON, attestationObject };
}

Deno.test("cadastro com desafio/origin/rpId certos passa e devolve a chave", async () => {
  const atestado = await montarAtestado({ challenge: "abc123" });
  const r = await verifyRegistration(atestado, "abc123", ORIGIN, RP_ID);
  assertEquals(r.ok, true);
  if (r.ok) assertEquals(r.credentialId, atestado.credentialId);
});

Deno.test("desafio de outra cerimonia e recusado", async () => {
  const atestado = await montarAtestado({ challenge: "abc123" });
  const r = await verifyRegistration(atestado, "outro", ORIGIN, RP_ID);
  assertEquals(r.ok, false);
  if (!r.ok) assertEquals(r.status, 401);
});

Deno.test("origin de outro site e recusado", async () => {
  const atestado = await montarAtestado({ challenge: "abc123", origin: "https://malicioso.example" });
  const r = await verifyRegistration(atestado, "abc123", ORIGIN, RP_ID);
  assertEquals(r.ok, false);
  if (!r.ok) assertEquals(r.status, 401);
});

Deno.test("rpIdHash de outro dominio e recusado", async () => {
  const atestado = await montarAtestado({ challenge: "abc123", rpId: "malicioso.example" });
  const r = await verifyRegistration(atestado, "abc123", ORIGIN, RP_ID);
  assertEquals(r.ok, false);
  if (!r.ok) assertEquals(r.status, 401);
});

Deno.test("chave publica que nao importa e recusada", async () => {
  const atestado = await montarAtestado({ challenge: "abc123", chaveRuim: true });
  const r = await verifyRegistration(atestado, "abc123", ORIGIN, RP_ID);
  assertEquals(r.ok, false);
  if (!r.ok) assertEquals(r.status, 400);
});

Deno.test("atestado malformado e recusado sem estourar", async () => {
  const r = await verifyRegistration(
    { credentialId: "a", clientDataJSON: "!!!", attestationObject: "!!!" },
    "abc123",
    ORIGIN,
    RP_ID,
  );
  assertEquals(r.ok, false);
});