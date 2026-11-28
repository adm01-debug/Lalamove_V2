export interface AuthenticatorAssertion {
  credentialId: string;
  clientDataJSON: string;
  authenticatorData: string;
  signature: string;
  userHandle?: string | null;
}

export interface PasskeyRow {
  id: string;
  user_id: string;
  public_key: string;
  counter: number | null;
}

export type PasskeyClient = {
  from(table: string): {
    select(cols: string): {
      eq(col: string, value: unknown): {
        maybeSingle(): PromiseLike<{ data: unknown; error: unknown }>;
      };
    };
    update(values: Record<string, unknown>): {
      eq(
        col: string,
        value: unknown,
      ): { eq(col: string, value: unknown): PromiseLike<{ error: unknown }> };
    };
    delete(): {
      eq(col: string, value: unknown): PromiseLike<{ error: unknown }>;
    };
  };
  rpc(
    fn: string,
    args: Record<string, unknown>,
  ): PromiseLike<{ data: unknown; error: unknown }>;
};

export type VerifyResult =
  | { ok: true; userId: string; counter: number }
  | { ok: false; status: 400 | 401 | 403 | 404 | 409; error: string };

const B64URL = /^[A-Za-z0-9_-]+$/;

export function b64urlToBytes(s: string): Uint8Array {
  if (!B64URL.test(s)) throw new Error("valor nao e base64url");
  const b64 = s.replace(/-/g, "+").replace(/_/g, "/") +
    "=".repeat((4 - (s.length % 4)) % 4);
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function bytesToB64url(bytes: Uint8Array): string {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

type CoseKey = {
  kty: number;
  crv?: number;
  n?: Uint8Array;
  e?: Uint8Array;
  x?: Uint8Array;
  y?: Uint8Array;
};

function readHead(
  bytes: Uint8Array,
  state: { i: number },
): { major: number; value: number } {
  const major = bytes[state.i] >> 5;
  const info = bytes[state.i] & 0x1f;
  state.i++;
  let value: number;
  if (info < 24) value = info;
  else if (info === 24) {
    value = bytes[state.i];
    state.i++;
  } else if (info === 25) {
    value = (bytes[state.i] << 8) | bytes[state.i + 1];
    state.i += 2;
  } else {
    value = ((bytes[state.i] << 24) | (bytes[state.i + 1] << 16) |
      (bytes[state.i + 2] << 8) | bytes[state.i + 3]) >>> 0;
    state.i += 4;
  }
  return { major, value };
}

/** Decodifica um COSE_Key (mapa CBOR inteiro → valor), que e o formato entregue por
 * `getPublicKey()` e gravado em `user_passkeys.public_key` pelo registerMutation. */
export function parseCoseKey(bytes: Uint8Array): CoseKey {
  const state = { i: 0 };
  const head = readHead(bytes, state);
  if (head.major !== 5) throw new Error("COSE_Key nao e um mapa CBOR");
  const key: CoseKey = { kty: 0 };
  for (let n = 0; n < head.value; n++) {
    const labelHead = readHead(bytes, state);
    if (labelHead.major === 0) {
      // rotulo positivo
    } else if (labelHead.major === 1) {
      labelHead.value = -1 - labelHead.value;
    } else {
      throw new Error("COSE_Key com rotulo nao inteiro");
    }
    const valHead = readHead(bytes, state);
    let value: number | Uint8Array;
    if (valHead.major === 0) value = valHead.value;
    else if (valHead.major === 1) value = -1 - valHead.value;
    else if (valHead.major === 2) {
      value = bytes.slice(state.i, state.i + valHead.value);
      state.i += valHead.value;
    } else {throw new Error(
        `COSE_Key com tipo CBOR nao suportado: ${valHead.major}`,
      );}
    switch (labelHead.value) {
      case 1:
        key.kty = value as number;
        break;
      case -1:
        key.crv = value as number;
        break;
      case -2:
        key.x = value as Uint8Array;
        break;
      case -3:
        key.y = value as Uint8Array;
        break;
      case -4:
        key.n = value as Uint8Array;
        break;
      case -5:
        key.e = value as Uint8Array;
        break;
    }
  }
  return key;
}

function concat(parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.length;
  }
  return out;
}

function derLen(len: number): Uint8Array {
  if (len < 128) return new Uint8Array([len]);
  if (len < 256) return new Uint8Array([0x81, len]);
  return new Uint8Array([0x82, len >> 8, len & 0xff]);
}

function rsaToSpki(n: Uint8Array, e: Uint8Array): Uint8Array {
  const integer = (bytes: Uint8Array): Uint8Array => {
    const stripped = bytes[0] === 0 ? bytes.slice(1) : bytes;
    const withSign = stripped[0] & 0x80
      ? concat([new Uint8Array([0]), stripped])
      : stripped;
    return concat([new Uint8Array([0x02]), derLen(withSign.length), withSign]);
  };
  const seq = (...parts: Uint8Array[]): Uint8Array => {
    const body = concat(parts);
    return concat([new Uint8Array([0x30]), derLen(body.length), body]);
  };
  const rsaPublicKey = seq(integer(n), integer(e));
  const bitString = concat([
    new Uint8Array([0x03]),
    derLen(rsaPublicKey.length + 1),
    new Uint8Array([0]),
    rsaPublicKey,
  ]);
  const algorithm = new Uint8Array([
    0x30,
    0x0d,
    0x06,
    0x09,
    0x2a,
    0x86,
    0x48,
    0x86,
    0xf7,
    0x0d,
    0x01,
    0x01,
    0x01,
    0x05,
    0x00,
  ]);
  return seq(algorithm, bitString);
}

export async function importCoseKey(key: CoseKey): Promise<CryptoKey> {
  if (key.kty === 2 && key.crv === 1 && key.x && key.y) {
    // ES256: a chave publica P-256 vai como ponto nao comprimido 0x04 || X || Y.
    return await crypto.subtle.importKey(
      "raw",
      toBuffer(concat([new Uint8Array([0x04]), key.x, key.y])),
      { name: "ECDSA", namedCurve: "P-256" },
      false,
      ["verify"],
    );
  }
  if (key.kty === 3 && key.n && key.e) {
    return await crypto.subtle.importKey(
      "spki",
      toBuffer(rsaToSpki(key.n, key.e)),
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      false,
      ["verify"],
    );
  }
  throw new Error("Tipo de chave COSE nao suportado");
}

/** SHA-256 do `clientDataJSON` precisa bater com o `challenge` gravado e com o
 * `origin` do site — sem isso a assinatura pode ser de outra cerimonia. */
export function checkClientData(
  clientDataJSON: Uint8Array,
  expectedChallenge: string,
  expectedOrigin: string,
): { ok: true } | { ok: false; error: string } {
  let parsed: { type?: string; challenge?: string; origin?: string };
  try {
    parsed = JSON.parse(new TextDecoder().decode(clientDataJSON));
  } catch {
    return { ok: false, error: "clientDataJSON invalido" };
  }
  if (parsed.type !== "webauthn.get") {
    return { ok: false, error: "clientDataJSON de tipo errado" };
  }
  if (parsed.challenge !== expectedChallenge) {
    return { ok: false, error: "challenge nao corresponde" };
  }
  if (parsed.origin !== expectedOrigin) {
    return { ok: false, error: "origin nao corresponde" };
  }
  return { ok: true };
}

/** `authenticatorData`: rpIdHash(32) | flags(1) | counter(4) | ... */
export function readAuthenticatorData(authenticatorData: Uint8Array): {
  rpIdHash: Uint8Array;
  userPresent: boolean;
  userVerified: boolean;
  counter: number;
} {
  if (authenticatorData.length < 37) {
    throw new Error("authenticatorData curto demais");
  }
  const view = new DataView(
    authenticatorData.buffer,
    authenticatorData.byteOffset,
    authenticatorData.byteLength,
  );
  const flags = authenticatorData[32];
  return {
    rpIdHash: authenticatorData.slice(0, 32),
    userPresent: (flags & 0x01) !== 0,
    userVerified: (flags & 0x04) !== 0,
    counter: view.getUint32(33),
  };
}

export async function sha256(bytes: Uint8Array): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", toBuffer(bytes)));
}

/** ECDSA do WebAuthn vem em DER; WebCrypto espera r||s. */
/** Copia para um ArrayBuffer concreto: `Uint8Array<ArrayBufferLike>` (o que vem de
 * `.slice`) nao satisfaz `BufferSource` no TypeScript 5.7+ por causa de SharedArrayBuffer. */
function toBuffer(bytes: Uint8Array): ArrayBuffer {
  const out = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(out).set(bytes);
  return out;
}

export function derToRawSignature(der: Uint8Array): ArrayBuffer {
  if (der[0] !== 0x30) throw new Error("assinatura nao e DER");
  let i = 2;
  if (der[1] & 0x80) i += der[1] & 0x7f;
  if (der[i] !== 0x02) throw new Error("assinatura DER sem r");
  const rLen = der[i + 1];
  const r = der.slice(i + 2, i + 2 + rLen);
  i = i + 2 + rLen;
  if (der[i] !== 0x02) throw new Error("assinatura DER sem s");
  const sLen = der[i + 1];
  const s = der.slice(i + 2, i + 2 + sLen);
  const trim = (v: Uint8Array): Uint8Array => {
    let start = 0;
    while (start < v.length - 32 && v[start] === 0) start++;
    return v.slice(start);
  };
  const pad = (v: Uint8Array): Uint8Array => {
    const out = new Uint8Array(32);
    out.set(v.slice(Math.max(0, v.length - 32)), 32 - Math.min(32, v.length));
    return out;
  };
  return toBuffer(concat([pad(trim(r)), pad(trim(s))]));
}

function isPasskeyRow(v: unknown): v is PasskeyRow {
  return typeof v === "object" && v !== null &&
    typeof (v as PasskeyRow).id === "string" &&
    typeof (v as PasskeyRow).user_id === "string" &&
    typeof (v as PasskeyRow).public_key === "string";
}

/**
 * Verifica a assercao do autenticador e consome o challenge. Nada disso existia no
 * cliente: `authenticateMutation` devolvia `{ success: true }` sem conferir assinatura
 * nem criar sessao, e o insert do challenge (sem sessao) era barrado pela RLS.
 */
export async function verifyAssertion(
  req: AuthenticatorAssertion,
  expectedOrigin: string,
  expectedRpId: string,
  client: PasskeyClient,
): Promise<VerifyResult> {
  let clientData: Uint8Array, authData: Uint8Array, signature: Uint8Array;
  try {
    clientData = b64urlToBytes(req.clientDataJSON);
    authData = b64urlToBytes(req.authenticatorData);
    signature = b64urlToBytes(req.signature);
    if (!B64URL.test(req.credentialId)) {
      throw new Error("credentialId invalido");
    }
  } catch {
    return { ok: false, status: 400, error: "Assercao malformada" };
  }

  // O challenge tem que existir, ser deste tipo e nao ter expirado.
  const parsed = (() => {
    try {
      return JSON.parse(new TextDecoder().decode(clientData)) as {
        challenge?: string;
      };
    } catch {
      return null;
    }
  })();
  if (!parsed?.challenge) {
    return { ok: false, status: 400, error: "clientDataJSON invalido" };
  }

  const { data: challengeRow, error: challengeError } = await client
    .from("webauthn_challenges")
    .select("id, challenge, type, expires_at")
    .eq("challenge", parsed.challenge)
    .maybeSingle();
  if (challengeError) {
    return { ok: false, status: 409, error: "Falha ao ler o challenge" };
  }
  if (!challengeRow) {
    return { ok: false, status: 401, error: "Challenge desconhecido" };
  }
  const row = challengeRow as {
    id: string;
    challenge: string;
    type: string;
    expires_at: string;
  };
  if (row.type !== "authentication") {
    return { ok: false, status: 401, error: "Challenge de tipo errado" };
  }
  if (new Date(row.expires_at).getTime() < Date.now()) {
    return { ok: false, status: 401, error: "Challenge expirado" };
  }

  const clientCheck = checkClientData(
    clientData,
    row.challenge,
    expectedOrigin,
  );
  if (!clientCheck.ok) {
    return { ok: false, status: 401, error: clientCheck.error };
  }

  const { data: passkeyRaw, error: passkeyError } = await client
    .from("user_passkeys")
    .select("id, user_id, public_key, counter")
    .eq("credential_id", req.credentialId)
    .maybeSingle();
  if (passkeyError) {
    return { ok: false, status: 409, error: "Falha ao ler a credencial" };
  }
  if (!isPasskeyRow(passkeyRaw)) {
    return { ok: false, status: 404, error: "Credencial nao cadastrada" };
  }
  const passkey = passkeyRaw;

  let authInfo;
  try {
    authInfo = readAuthenticatorData(authData);
  } catch {
    return { ok: false, status: 400, error: "authenticatorData invalido" };
  }
  if (!authInfo.userPresent) {
    return { ok: false, status: 401, error: "Usuario nao presente" };
  }

  const expectedRpIdHash = await sha256(new TextEncoder().encode(expectedRpId));
  if (bytesToB64url(expectedRpIdHash) !== bytesToB64url(authInfo.rpIdHash)) {
    return { ok: false, status: 401, error: "rpId nao corresponde" };
  }

  let verified = false;
  try {
    const key = await importCoseKey(
      parseCoseKey(b64urlToBytes(passkey.public_key)),
    );
    const signed = concat([authData, await sha256(clientData)]);
    if (key.algorithm.name === "ECDSA") {
      verified = await crypto.subtle.verify(
        { name: "ECDSA", hash: "SHA-256" },
        key,
        derToRawSignature(signature),
        toBuffer(signed),
      );
    } else {
      verified = await crypto.subtle.verify(
        "RSASSA-PKCS1-v1_5",
        key,
        toBuffer(signature),
        toBuffer(signed),
      );
    }
  } catch {
    verified = false;
  }
  if (!verified) {
    return { ok: false, status: 401, error: "Assinatura invalida" };
  }

  // Replay: o contador nao pode retroceder (0 significa "autenticador sem contador").
  const storedCounter = Number(passkey.counter ?? 0);
  if (storedCounter !== 0 || authInfo.counter !== 0) {
    if (authInfo.counter <= storedCounter) {
      return {
        ok: false,
        status: 401,
        error: "Contador nao avancou (possivel replay)",
      };
    }
  }

  // Consome o challenge antes de qualquer efeito, para que a mesma assercao nao
  // possa ser reapresentada.
  const { error: deleteError } = await client.from("webauthn_challenges")
    .delete().eq("id", row.id);
  if (deleteError) {
    return { ok: false, status: 409, error: "Falha ao consumir o challenge" };
  }

  await client
    .from("user_passkeys")
    .update({
      counter: authInfo.counter,
      last_used_at: new Date().toISOString(),
    })
    .eq("id", passkey.id)
    .eq("user_id", passkey.user_id);

  return { ok: true, userId: passkey.user_id, counter: authInfo.counter };
}
