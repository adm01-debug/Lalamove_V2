import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  type AuthenticatorAssertion,
  b64urlToBytes,
  bytesToB64url,
  checkClientData,
  derToRawSignature,
  parseCoseKey,
  type PasskeyClient,
  readAuthenticatorData,
  sha256,
  verifyAssertion,
} from "./verify.ts";

const ORIGIN = "https://painel.lalamove.test";
const RP_ID = "painel.lalamove.test";
const CHALLENGE = "Y2hhbGxlbmdlLWRlLXRlc3Rl"; // base64url qualquer
const USER = "33333333-3333-4333-8333-333333333333";

// ── gerador de assercao WebAuthn ES256 ──────────────────────────────────────
function coseEC2(x: Uint8Array, y: Uint8Array): Uint8Array {
  // {1: 2, 3: -7, -1: 1, -2: x, -3: y}  (mapa CBOR de 5 pares)
  const parts: number[] = [0xa5];
  parts.push(0x01, 0x02); // 1: kty=EC2
  parts.push(0x03, 0x26); // 3: alg=-7
  parts.push(0x20, 0x01); // -1: crv=P-256
  parts.push(0x21, 0x58, x.length, ...x); // -2: x
  parts.push(0x22, 0x58, y.length, ...y); // -3: y
  return new Uint8Array(parts);
}

async function makeKeyPair() {
  const pair = await crypto.subtle.generateKey(
    { name: "ECDSA", namedCurve: "P-256" },
    true,
    ["sign", "verify"],
  );
  const raw = new Uint8Array(
    await crypto.subtle.exportKey("raw", pair.publicKey),
  );
  return { pair, x: raw.slice(1, 33), y: raw.slice(33, 65) };
}

function derFromRaw(raw: Uint8Array): Uint8Array {
  const enc = (v: Uint8Array): number[] => {
    let i = 0;
    while (i < v.length - 1 && v[i] === 0) i++;
    let body = Array.from(v.slice(i));
    if (body[0] & 0x80) body = [0, ...body];
    return [0x02, body.length, ...body];
  };
  const r = enc(raw.slice(0, 32));
  const s = enc(raw.slice(32));
  const body = [...r, ...s];
  return new Uint8Array([0x30, body.length, ...body]);
}

async function makeAssertion(opts: {
  privateKey: CryptoKey;
  rpId?: string;
  counter?: number;
  origin?: string;
  challenge?: string;
  tamper?: boolean;
}): Promise<AuthenticatorAssertion> {
  const clientDataJSON = new TextEncoder().encode(JSON.stringify({
    type: "webauthn.get",
    challenge: opts.challenge ?? CHALLENGE,
    origin: opts.origin ?? ORIGIN,
  }));
  const authData = new Uint8Array(37);
  authData.set(await sha256(new TextEncoder().encode(opts.rpId ?? RP_ID)), 0);
  authData[32] = 0x05; // UP + UV
  new DataView(authData.buffer).setUint32(33, opts.counter ?? 1);
  const signed = new Uint8Array([
    ...authData,
    ...(await sha256(clientDataJSON)),
  ]);
  const raw = new Uint8Array(
    await crypto.subtle.sign(
      { name: "ECDSA", hash: "SHA-256" },
      opts.privateKey,
      signed,
    ),
  );
  const der = derFromRaw(raw);
  if (opts.tamper) der[der.length - 1] ^= 0xff;
  return {
    credentialId: "cred-abc",
    clientDataJSON: bytesToB64url(clientDataJSON),
    authenticatorData: bytesToB64url(authData),
    signature: bytesToB64url(der),
  };
}

// ── fake do PostgREST ───────────────────────────────────────────────────────
function fakeClient(opts: {
  challenge?: {
    id: string;
    challenge: string;
    type: string;
    expires_at: string;
  } | null;
  passkey?: {
    id: string;
    user_id: string;
    public_key: string;
    counter: number | null;
  } | null;
  deleteError?: unknown;
}) {
  const state = {
    deleted: false,
    updated: null as Record<string, unknown> | null,
  };
  const client = {
    from(table: string) {
      return {
        select() {
          return {
            eq() {
              return {
                maybeSingle: () =>
                  Promise.resolve({
                    data: table === "webauthn_challenges"
                      ? (opts.challenge ?? null)
                      : (opts.passkey ?? null),
                    error: null,
                  }),
              };
            },
          };
        },
        update(values: Record<string, unknown>) {
          return {
            eq() {
              return {
                eq: () => {
                  state.updated = values;
                  return Promise.resolve({ error: null });
                },
              };
            },
          };
        },
        delete() {
          return {
            eq: () => {
              if (opts.deleteError) {
                return Promise.resolve({ error: opts.deleteError });
              }
              state.deleted = true;
              return Promise.resolve({ error: null });
            },
          };
        },
      };
    },
    rpc: () => Promise.resolve({ data: null, error: null }),
  } as unknown as PasskeyClient;
  return { client, state };
}

const futureChallenge = () => ({
  id: "ch1",
  challenge: CHALLENGE,
  type: "authentication",
  expires_at: new Date(Date.now() + 60_000).toISOString(),
});

Deno.test("assercao valida autentica o dono da credencial e consome o challenge", async () => {
  const { pair, x, y } = await makeKeyPair();
  const assertion = await makeAssertion({ privateKey: pair.privateKey });
  const { client, state } = fakeClient({
    challenge: futureChallenge(),
    passkey: {
      id: "pk1",
      user_id: USER,
      public_key: bytesToB64url(coseEC2(x, y)),
      counter: 0,
    },
  });
  const r = await verifyAssertion(assertion, ORIGIN, RP_ID, client);
  assertEquals(r, { ok: true, userId: USER, counter: 1 });
  assertEquals(state.deleted, true);
  assertEquals(state.updated?.counter, 1);
});

Deno.test("assinatura adulterada e 401 e nada e consumido", async () => {
  const { pair, x, y } = await makeKeyPair();
  const assertion = await makeAssertion({
    privateKey: pair.privateKey,
    tamper: true,
  });
  const { client, state } = fakeClient({
    challenge: futureChallenge(),
    passkey: {
      id: "pk1",
      user_id: USER,
      public_key: bytesToB64url(coseEC2(x, y)),
      counter: 0,
    },
  });
  const r = await verifyAssertion(assertion, ORIGIN, RP_ID, client);
  assertEquals(r.ok, false);
  assertEquals(r.ok === false && r.error, "Assinatura invalida");
  assertEquals(state.deleted, false);
});

Deno.test("credencial de outra chave nao autentica (assinatura de terceiro)", async () => {
  const minha = await makeKeyPair();
  const outra = await makeKeyPair();
  const assertion = await makeAssertion({ privateKey: outra.pair.privateKey });
  const { client } = fakeClient({
    challenge: futureChallenge(),
    passkey: {
      id: "pk1",
      user_id: USER,
      public_key: bytesToB64url(coseEC2(minha.x, minha.y)),
      counter: 0,
    },
  });
  const r = await verifyAssertion(assertion, ORIGIN, RP_ID, client);
  assertEquals(r.ok === false && r.error, "Assinatura invalida");
});

Deno.test("origin diferente e 401 (cerimonia de outro site)", async () => {
  const { pair, x, y } = await makeKeyPair();
  const assertion = await makeAssertion({
    privateKey: pair.privateKey,
    origin: "https://malicioso.test",
  });
  const { client } = fakeClient({
    challenge: futureChallenge(),
    passkey: {
      id: "pk1",
      user_id: USER,
      public_key: bytesToB64url(coseEC2(x, y)),
      counter: 0,
    },
  });
  const r = await verifyAssertion(assertion, ORIGIN, RP_ID, client);
  assertEquals(r.ok === false && r.error, "origin nao corresponde");
});

Deno.test("rpId diferente e 401", async () => {
  const { pair, x, y } = await makeKeyPair();
  const assertion = await makeAssertion({
    privateKey: pair.privateKey,
    rpId: "outro.test",
  });
  const { client } = fakeClient({
    challenge: futureChallenge(),
    passkey: {
      id: "pk1",
      user_id: USER,
      public_key: bytesToB64url(coseEC2(x, y)),
      counter: 0,
    },
  });
  const r = await verifyAssertion(assertion, ORIGIN, RP_ID, client);
  assertEquals(r.ok === false && r.error, "rpId nao corresponde");
});

Deno.test("challenge expirado e 401", async () => {
  const { pair, x, y } = await makeKeyPair();
  const assertion = await makeAssertion({ privateKey: pair.privateKey });
  const { client } = fakeClient({
    challenge: {
      ...futureChallenge(),
      expires_at: new Date(Date.now() - 1000).toISOString(),
    },
    passkey: {
      id: "pk1",
      user_id: USER,
      public_key: bytesToB64url(coseEC2(x, y)),
      counter: 0,
    },
  });
  const r = await verifyAssertion(assertion, ORIGIN, RP_ID, client);
  assertEquals(r.ok === false && r.error, "Challenge expirado");
});

Deno.test("challenge desconhecido e 401", async () => {
  const { pair, x, y } = await makeKeyPair();
  const assertion = await makeAssertion({ privateKey: pair.privateKey });
  const { client } = fakeClient({
    challenge: null,
    passkey: {
      id: "pk1",
      user_id: USER,
      public_key: bytesToB64url(coseEC2(x, y)),
      counter: 0,
    },
  });
  const r = await verifyAssertion(assertion, ORIGIN, RP_ID, client);
  assertEquals(r.ok === false && r.error, "Challenge desconhecido");
});

Deno.test("contador que nao avanca e 401 (replay)", async () => {
  const { pair, x, y } = await makeKeyPair();
  const assertion = await makeAssertion({
    privateKey: pair.privateKey,
    counter: 5,
  });
  const { client } = fakeClient({
    challenge: futureChallenge(),
    passkey: {
      id: "pk1",
      user_id: USER,
      public_key: bytesToB64url(coseEC2(x, y)),
      counter: 5,
    },
  });
  const r = await verifyAssertion(assertion, ORIGIN, RP_ID, client);
  assertEquals(
    r.ok === false && r.error,
    "Contador nao avancou (possivel replay)",
  );
});

Deno.test("credencial inexistente e 404", async () => {
  const { pair } = await makeKeyPair();
  const assertion = await makeAssertion({ privateKey: pair.privateKey });
  const { client } = fakeClient({
    challenge: futureChallenge(),
    passkey: null,
  });
  const r = await verifyAssertion(assertion, ORIGIN, RP_ID, client);
  assertEquals(r.ok === false && r.status, 404);
});

Deno.test("helpers: b64url, clientData e authenticatorData", async () => {
  const bytes = new Uint8Array([0, 1, 250, 255]);
  assertEquals(bytesToB64url(bytes), "AAH6_w");
  assertEquals(Array.from(b64urlToBytes("AAH6_w")), [0, 1, 250, 255]);
  const cd = new TextEncoder().encode(
    JSON.stringify({ type: "webauthn.get", challenge: "c", origin: ORIGIN }),
  );
  assertEquals(checkClientData(cd, "c", ORIGIN), { ok: true });
  assertEquals(checkClientData(cd, "outro", ORIGIN), {
    ok: false,
    error: "challenge nao corresponde",
  });
  const ad = new Uint8Array(37);
  ad[32] = 0x05;
  assertEquals(readAuthenticatorData(ad).userVerified, true);
});

Deno.test("derToRawSignature desfaz o DER do ECDSA", async () => {
  const { pair } = await makeKeyPair();
  const msg = new TextEncoder().encode("oi");
  const raw = new Uint8Array(
    await crypto.subtle.sign(
      { name: "ECDSA", hash: "SHA-256" },
      pair.privateKey,
      msg,
    ),
  );
  const der = derFromRaw(raw);
  assertEquals(
    bytesToB64url(new Uint8Array(derToRawSignature(der))),
    bytesToB64url(raw),
  );
  const pub = await crypto.subtle.importKey(
    "raw",
    new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey)),
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["verify"],
  );
  assertEquals(
    await crypto.subtle.verify(
      { name: "ECDSA", hash: "SHA-256" },
      pub,
      raw,
      msg,
    ),
    true,
  );
});

Deno.test("parseCoseKey le kty/crv/x/y do formato gravado no banco", async () => {
  const { x, y } = await makeKeyPair();
  const key = parseCoseKey(coseEC2(x, y));
  assertEquals(key.kty, 2);
  assertEquals(key.crv, 1);
  assertEquals(Array.from(key.x!), Array.from(x));
  assertEquals(Array.from(key.y!), Array.from(y));
});
