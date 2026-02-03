// verify webhook signature without using Node 'crypto'

export class ElevenLabsSignatureError extends Error {
  code:
    | "MISSING_HEADER"
    | "MALFORMED_HEADER"
    | "MISSING_SECRET"
    | "STALE_TIMESTAMP"
    | "SIGNATURE_MISMATCH";
  status: number;
  constructor(
    message: string,
    code:
      | "MISSING_HEADER"
      | "MALFORMED_HEADER"
      | "MISSING_SECRET"
      | "STALE_TIMESTAMP"
      | "SIGNATURE_MISMATCH",
    status = 400,
  ) {
    super(message);
    this.name = "ElevenLabsSignatureError";
    this.code = code;
    this.status = status;
  }
}

const te = new TextEncoder();

/** Copy bytes into a *new* ArrayBuffer (never returns SharedArrayBuffer). */
function bytesToArrayBuffer(u8: Uint8Array): ArrayBuffer {
  const ab = new ArrayBuffer(u8.byteLength);
  new Uint8Array(ab).set(u8);
  return ab;
}

function utf8(str: string): Uint8Array {
  return te.encode(str);
}

/** Normalize to ArrayBuffer without using `.buffer.slice()` (avoids SAB union). */
function toArrayBufferStrict(
  data: Uint8Array | ArrayBuffer | string | /* defensive */ SharedArrayBuffer,
): ArrayBuffer {
  if (typeof data === "string") return bytesToArrayBuffer(utf8(data));
  // If it's already an ArrayBuffer, just return it
  if (data instanceof ArrayBuffer) return data;
  // If it's a Uint8Array (or any TypedArray), copy to a fresh ArrayBuffer
  if (ArrayBuffer.isView(data))
    return bytesToArrayBuffer(
      new Uint8Array(data.buffer, data.byteOffset, data.byteLength),
    );
  // If it's a SharedArrayBuffer (runtime may not have SAB; guard safely)
  if (
    typeof SharedArrayBuffer !== "undefined" &&
    data instanceof SharedArrayBuffer
  ) {
    return bytesToArrayBuffer(new Uint8Array(data));
  }
  // Fallback: treat as bytes
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return bytesToArrayBuffer(new Uint8Array(data as any));
}

function hexFromBytes(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i++)
    out += bytes[i].toString(16).padStart(2, "0");
  return out;
}

// Constant-time compare for same-length byte arrays
function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

async function hmacSha256Hex(secret: string, msg: Uint8Array): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    toArrayBufferStrict(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, toArrayBufferStrict(msg));
  return hexFromBytes(new Uint8Array(sig));
}

/**
 * Verify an ElevenLabs webhook signature using Web Crypto.
 *
 * @param rawBody - The **exact raw** request body (bytes or string).
 * @param signatureHeader - `ElevenLabs-Signature` header value ("t=...,v0=...").
 * @param secret - Webhook signing secret.
 * @param toleranceSeconds - Timestamp skew allowance (default 1800s).
 */
export async function verifyElevenLabsSignature({
  rawBody,
  signatureHeader,
  secret,
  toleranceSeconds = 30 * 60,
}: {
  rawBody: Uint8Array | ArrayBuffer | string;
  signatureHeader: string | null | undefined;
  secret: string | undefined;
  toleranceSeconds?: number;
}): Promise<true> {
  if (!signatureHeader) {
    throw new ElevenLabsSignatureError(
      "Missing ElevenLabs-Signature header",
      "MISSING_HEADER",
    );
  }
  if (!secret) {
    throw new ElevenLabsSignatureError(
      "Missing webhook secret",
      "MISSING_SECRET",
    );
  }

  // Parse "t=<unix>,v0=<hex>"
  const parts = signatureHeader.split(",").map((p) => p.trim());
  const kv = new Map<string, string>();
  for (const p of parts) {
    const [k, v] = p.split("=", 2);
    if (!k || !v) continue;
    kv.set(k, v);
  }
  const tStr = kv.get("t");
  let v0 = kv.get("v0");
  if (!tStr || !/^\d+$/.test(tStr) || !v0) {
    throw new ElevenLabsSignatureError(
      "Malformed ElevenLabs-Signature header",
      "MALFORMED_HEADER",
    );
  }
  if (v0.startsWith("v0=")) v0 = v0.slice(3);
  if (!/^[a-f0-9]{64}$/i.test(v0)) {
    throw new ElevenLabsSignatureError(
      "Malformed v0 signature",
      "MALFORMED_HEADER",
    );
  }

  const timestamp = Number(tStr);
  const now = Math.floor(Date.now() / 1000);
  if (Math.abs(now - timestamp) > toleranceSeconds) {
    throw new ElevenLabsSignatureError(
      "Stale or skewed signature timestamp",
      "STALE_TIMESTAMP",
    );
  }

  // Build `${t}.${rawBody}` without JSON parsing
  const bodyBytes =
    typeof rawBody === "string"
      ? utf8(rawBody)
      : rawBody instanceof ArrayBuffer
        ? new Uint8Array(rawBody)
        : rawBody; // Uint8Array
  const prefix = utf8(`${tStr}.`);
  const msg = new Uint8Array(prefix.length + bodyBytes.length);
  msg.set(prefix, 0);
  msg.set(bodyBytes, prefix.length);

  const expectedHex = (await hmacSha256Hex(secret, msg)).toLowerCase();
  const providedHex = v0.toLowerCase();

  if (!constantTimeEqual(utf8(expectedHex), utf8(providedHex))) {
    throw new ElevenLabsSignatureError(
      "Signature mismatch",
      "SIGNATURE_MISMATCH",
    );
  }
  return true;
}
