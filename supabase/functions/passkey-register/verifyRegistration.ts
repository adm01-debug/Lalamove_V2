/**
 * A-FE-26: verificacao do CADASTRO de passkey.
 *
 * Antes, o navegador gravava o desafio, criava a credencial e apagava o desafio
 * sem conferir nada: um POST direto nao autenticado podia registrar uma chave
 * publica qualquer, e o desafio era decorativo. O login (`verifyAssertion`) ja
 * conferia a assinatura; o cadastro passa a conferir do mesmo jeito.
 *
 * Reaproveita os decodificadores de `../passkey-login/verify.ts` — sao os mesmos
 * formatos (base64url, CBOR, COSE_Key) e nao faz sentido ter duas copias.
 */
import {
  b64urlToBytes,
  bytesToB64url,
  importCoseKey,
  parseCoseKey,
  readAuthenticatorData,
  sha256,
} from "../passkey-login/verify.ts";

export interface AuthenticatorAttestation {
  credentialId: string;
  clientDataJSON: string;
  /** `attestationObject` cru (CBOR), como o navegador entregou. */
  attestationObject: string;
}

export type VerifyRegistrationResult =
  | { ok: true; credentialId: string; publicKey: string; counter: number }
  | { ok: false; status: 400 | 401 | 409; error: string };

const B64URL = /^[A-Za-z0-9_-]+$/;

/**
 * Le um mapa CBOR raso, que e tudo que o `attestationObject` usa quando
 * `attestation` e "none": fmt (texto), attStmt (mapa) e authData (bytes).
 */
function decodeCborMap(
  bytes: Uint8Array,
): Map<string, Uint8Array | string> | null {
  let i = 0;
  const head = (): { major: number; value: number; indefinite: boolean } | null => {
    if (i >= bytes.length) return null;
    const first = bytes[i++];
    const major = first >> 5;
    const additional = first & 0x1f;
    if (additional < 24) return { major, value: additional, indefinite: false };
    if (additional === 24) {
      if (i >= bytes.length) return null;
      return { major, value: bytes[i++], indefinite: false };
    }
    if (additional === 25) {
      if (i + 1 >= bytes.length) return null;
      const v = (bytes[i] << 8) | bytes[i + 1];
      i += 2;
      return { major, value: v, indefinite: false };
    }
    return null;
  };

  const top = head();
  if (!top || top.major !== 5) return null;
  const values = new Map<string, Uint8Array | string>();
  for (let n = 0; n < top.value; n++) {
    const key = head();
    if (!key || key.major !== 3) return null;
    const keyText = new TextDecoder().decode(bytes.slice(i, i + key.value));
    i += key.value;

    const value = head();
    if (!value) return null;
    if (value.major === 2) {
      values.set(keyText, bytes.slice(i, i + value.value));
      i += value.value;
    } else if (value.major === 3) {
      values.set(keyText, new TextDecoder().decode(bytes.slice(i, i + value.value)));
      i += value.value;
    } else if (value.major === 5) {
      // attStmt: mapa aninhado; nao usamos o conteudo, so precisamos pular.
      const pular = value; // leitura das chaves ja consumiu o cabecalho
      for (let m = 0; m < pular.value; m++) {
        for (let par = 0; par < 2; par++) {
          const h = head();
          if (!h) return null;
          if (h.major === 2 || h.major === 3) i += h.value;
        }
      }
      values.set(keyText, new Uint8Array(0));
    } else {
      return null;
    }
  }
  return values;
}

export function bytesToHex(bytes: Uint8Array): string {
  let out = "";
  for (const b of bytes) out += b.toString(16).padStart(2, "0");
  return out;
}

/**
 * Confere o atestado de cadastro contra o desafio que a edge emitiu.
 *
 * `attestation: 'none'` no cliente significa que nao ha atestado de fabricante —
 * e isso nao e o que se confere aqui. Confere-se que desafio, origin e rpIdHash
 * sao desta cerimonia e que a chave publica do COSE e importavel, para nao gravar
 * um passkey que nunca autentica.
 */
export async function verifyRegistration(
  req: AuthenticatorAttestation,
  expectedChallenge: string,
  expectedOrigin: string,
  expectedRpId: string,
): Promise<VerifyRegistrationResult> {
  if (!B64URL.test(req.credentialId)) {
    return { ok: false, status: 400, error: "credentialId invalido" };
  }

  let clientData: Uint8Array, attestationBytes: Uint8Array;
  try {
    clientData = b64urlToBytes(req.clientDataJSON);
    attestationBytes = b64urlToBytes(req.attestationObject);
  } catch {
    return { ok: false, status: 400, error: "Atestado malformado" };
  }

  // O `checkClientData` existente exige type="webauthn.get" (login). No cadastro
  // vem "webauthn.create", entao a checagem e feita aqui com a mesma regra.
  let parsed: { type?: string; challenge?: string; origin?: string };
  try {
    parsed = JSON.parse(new TextDecoder().decode(clientData));
  } catch {
    return { ok: false, status: 400, error: "clientDataJSON invalido" };
  }
  if (parsed.type !== "webauthn.create") {
    return { ok: false, status: 400, error: "clientDataJSON de tipo errado" };
  }
  if (parsed.challenge !== expectedChallenge) {
    return { ok: false, status: 401, error: "challenge nao corresponde" };
  }
  if (parsed.origin !== expectedOrigin) {
    return { ok: false, status: 401, error: "origin nao corresponde" };
  }

  const valores = decodeCborMap(attestationBytes);
  if (!valores) {
    return { ok: false, status: 400, error: "attestationObject invalido" };
  }
  const authData = valores.get("authData");
  if (!(authData instanceof Uint8Array) || authData.length === 0) {
    return { ok: false, status: 400, error: "attestationObject sem authData" };
  }

  let dados: ReturnType<typeof readAuthenticatorData>;
  try {
    dados = readAuthenticatorData(authData);
  } catch {
    return { ok: false, status: 400, error: "authenticatorData invalido" };
  }
  if (!dados.userPresent) {
    return { ok: false, status: 401, error: "autenticador nao confirmou o usuario" };
  }

  const hashRpId = await sha256(new TextEncoder().encode(expectedRpId));
  if (bytesToB64url(dados.rpIdHash) !== bytesToB64url(hashRpId)) {
    return { ok: false, status: 401, error: "rpIdHash nao corresponde" };
  }

  // authData de cadastro: rpIdHash(32) | flags(1) | counter(4) | aaguid(16) |
  // credIdLen(2) | credId | COSE_Key
  if (authData.length < 55) {
    return { ok: false, status: 400, error: "authData curto demais para cadastro" };
  }
  const view = new DataView(authData.buffer, authData.byteOffset, authData.byteLength);
  const lenCredencial = view.getUint16(53);
  if (authData.length < 55 + lenCredencial) {
    return { ok: false, status: 400, error: "credentialId truncado" };
  }
  const credencialNoAtestado = bytesToB64url(authData.slice(55, 55 + lenCredencial));
  if (credencialNoAtestado !== req.credentialId) {
    return { ok: false, status: 401, error: "credentialId nao corresponde ao atestado" };
  }

  const chavePublica = authData.slice(55 + lenCredencial);
  try {
    // Importar de verdade: chave que nao importa nunca autentica, e gravar assim
    // deixaria o usuario com um passkey que parece cadastrado e nunca entra.
    await importCoseKey(parseCoseKey(chavePublica));
  } catch {
    return { ok: false, status: 400, error: "chave publica do atestado invalida" };
  }

  return {
    ok: true,
    credentialId: req.credentialId,
    publicKey: bytesToB64url(chavePublica),
    counter: dados.counter,
  };
}