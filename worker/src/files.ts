import type { Env } from "./env";

/** Raw-byte cap when R2 is not bound. Chunks stay well under D1's statement size. */
export const D1_FILE_CAP = 1_500_000;
export const D1_CHUNK_BYTES = 48_000;

export function encodeBase64(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode(...bytes.subarray(i, Math.min(bytes.length, i + 0x8000)));
  }
  return btoa(bin);
}

export function decodeBase64(value: string): Uint8Array {
  const bin = atob(value);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function chunkBase64(bytes: Uint8Array): string[] {
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += D1_CHUNK_BYTES) {
    parts.push(encodeBase64(bytes.subarray(i, Math.min(bytes.length, i + D1_CHUNK_BYTES))));
  }
  return parts;
}

export function joinChunks(parts: string[]): Uint8Array {
  const pieces = parts.map(decodeBase64);
  const total = pieces.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of pieces) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

/** R2 when the binding exists; otherwise chunked rows in D1. */
export async function storeFile(env: Env, userId: string, docId: string, bytes: Uint8Array, mime: string): Promise<string | null> {
  if (env.FILES) {
    const key = `${userId}/${docId}`;
    await env.FILES.put(key, bytes, { httpMetadata: { contentType: mime } });
    return key;
  }
  if (bytes.byteLength > D1_FILE_CAP) throw new Error("storage");
  const parts = chunkBase64(bytes);
  for (let idx = 0; idx < parts.length; idx++) {
    await env.DB.prepare("INSERT INTO document_chunks (document_id, idx, data) VALUES (?, ?, ?)").bind(docId, idx, parts[idx]).run();
  }
  return null;
}

export async function loadFile(env: Env, doc: { id?: string; r2_key: string | null; body_b64: string | null }): Promise<Uint8Array | null> {
  if (doc.r2_key && env.FILES) {
    const obj = await env.FILES.get(doc.r2_key);
    if (obj) return new Uint8Array(await obj.arrayBuffer());
  }
  if (doc.id) {
    const rows = await env.DB.prepare("SELECT data FROM document_chunks WHERE document_id = ? ORDER BY idx").bind(doc.id).all<{ data: string }>();
    if (rows.results && rows.results.length) return joinChunks(rows.results.map((row) => row.data));
  }
  if (doc.body_b64) return decodeBase64(doc.body_b64);
  return null;
}

export async function deleteFile(env: Env, doc: { id: string; r2_key: string | null }): Promise<void> {
  if (doc.r2_key && env.FILES) await env.FILES.delete(doc.r2_key);
  await env.DB.prepare("DELETE FROM document_chunks WHERE document_id = ?").bind(doc.id).run();
}
