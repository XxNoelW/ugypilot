/** Passkeys. The browser sends the SPKI public key from getPublicKey(), so we do not parse attestation CBOR. */

export function b64urlToBytes(value: string): Uint8Array {
  const pad = value.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((value.length + 3) % 4);
  const bin = atob(pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function bytesToB64url(bytes: Uint8Array): string {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

/** WebAuthn signatures are DER. WebCrypto verifies IEEE P1363 (r || s). */
export function derToP1363(sig: Uint8Array, size = 32): Uint8Array {
  if (sig.length === size * 2 && sig[0] !== 0x30) return sig;
  if (sig[0] !== 0x30) return sig;
  let i = 2;
  if (sig[1] & 0x80) i = 2 + (sig[1] & 0x7f);
  if (sig[i] !== 0x02) return sig;
  const rLen = sig[i + 1];
  let r = sig.slice(i + 2, i + 2 + rLen);
  i = i + 2 + rLen;
  if (sig[i] !== 0x02) return sig;
  const sLen = sig[i + 1];
  let s = sig.slice(i + 2, i + 2 + sLen);
  if (r.length > size) r = r.slice(r.length - size);
  if (s.length > size) s = s.slice(s.length - size);
  const out = new Uint8Array(size * 2);
  out.set(r, size - r.length);
  out.set(s, size * 2 - s.length);
  return out;
}

export function clientDataOk(clientDataJSON: string, expectedChallenge: string, expectedType: string, origin: string): boolean {
  try {
    const json = JSON.parse(new TextDecoder().decode(b64urlToBytes(clientDataJSON))) as {
      type?: string;
      challenge?: string;
      origin?: string;
    };
    return json.type === expectedType && json.challenge === expectedChallenge && json.origin === origin;
  } catch {
    return false;
  }
}

export async function verifyAssertion(opts: {
  publicKeySpkiB64url: string;
  authenticatorDataB64url: string;
  clientDataJSONB64url: string;
  signatureB64url: string;
  challenge: string;
  origin: string;
}): Promise<boolean> {
  if (!clientDataOk(opts.clientDataJSONB64url, opts.challenge, "webauthn.get", opts.origin)) return false;
  const authData = b64urlToBytes(opts.authenticatorDataB64url);
  const client = b64urlToBytes(opts.clientDataJSONB64url);
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", client));
  const signed = new Uint8Array(authData.length + hash.length);
  signed.set(authData, 0);
  signed.set(hash, authData.length);
  const key = await crypto.subtle.importKey(
    "spki",
    b64urlToBytes(opts.publicKeySpkiB64url),
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["verify"],
  );
  const sig = derToP1363(b64urlToBytes(opts.signatureB64url));
  return crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, sig, signed);
}
