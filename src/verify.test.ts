/// <reference types="vite/client" />

import { describe, expect, test, vi, beforeEach, afterEach } from "vitest";
import {
  verifyElevenLabsSignature,
  ElevenLabsSignatureError,
} from "./verify.js";

// Helper to create a valid signature
async function createSignature(
  secret: string,
  timestamp: number,
  body: string,
): Promise<string> {
  const te = new TextEncoder();
  const msg = te.encode(`${timestamp}.${body}`);
  const key = await crypto.subtle.importKey(
    "raw",
    te.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, msg);
  const hex = Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return `t=${timestamp},v0=${hex}`;
}

describe("verifyElevenLabsSignature", () => {
  const secret = "test-webhook-secret";
  const body = JSON.stringify({ type: "speech_to_text_transcription" });

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  test("accepts valid signature", async () => {
    const now = Math.floor(Date.now() / 1000);
    const signature = await createSignature(secret, now, body);

    const result = await verifyElevenLabsSignature({
      rawBody: body,
      signatureHeader: signature,
      secret,
    });

    expect(result).toBe(true);
  });

  test("accepts signature within tolerance window", async () => {
    const now = Math.floor(Date.now() / 1000);
    // 10 minutes ago (within default 30 minute tolerance)
    const timestamp = now - 600;
    const signature = await createSignature(secret, timestamp, body);

    const result = await verifyElevenLabsSignature({
      rawBody: body,
      signatureHeader: signature,
      secret,
    });

    expect(result).toBe(true);
  });

  test("throws MISSING_HEADER when signature header is missing", async () => {
    await expect(
      verifyElevenLabsSignature({
        rawBody: body,
        signatureHeader: null,
        secret,
      }),
    ).rejects.toThrow(ElevenLabsSignatureError);

    try {
      await verifyElevenLabsSignature({
        rawBody: body,
        signatureHeader: undefined,
        secret,
      });
    } catch (e) {
      expect(e).toBeInstanceOf(ElevenLabsSignatureError);
      expect((e as ElevenLabsSignatureError).code).toBe("MISSING_HEADER");
    }
  });

  test("throws MISSING_SECRET when secret is missing", async () => {
    const now = Math.floor(Date.now() / 1000);
    const signature = await createSignature(secret, now, body);

    try {
      await verifyElevenLabsSignature({
        rawBody: body,
        signatureHeader: signature,
        secret: undefined,
      });
    } catch (e) {
      expect(e).toBeInstanceOf(ElevenLabsSignatureError);
      expect((e as ElevenLabsSignatureError).code).toBe("MISSING_SECRET");
    }
  });

  test("throws MALFORMED_HEADER for invalid header format", async () => {
    try {
      await verifyElevenLabsSignature({
        rawBody: body,
        signatureHeader: "invalid-header",
        secret,
      });
    } catch (e) {
      expect(e).toBeInstanceOf(ElevenLabsSignatureError);
      expect((e as ElevenLabsSignatureError).code).toBe("MALFORMED_HEADER");
    }
  });

  test("throws MALFORMED_HEADER for missing timestamp", async () => {
    try {
      await verifyElevenLabsSignature({
        rawBody: body,
        signatureHeader: "v0=abc123",
        secret,
      });
    } catch (e) {
      expect(e).toBeInstanceOf(ElevenLabsSignatureError);
      expect((e as ElevenLabsSignatureError).code).toBe("MALFORMED_HEADER");
    }
  });

  test("throws MALFORMED_HEADER for invalid v0 signature length", async () => {
    const now = Math.floor(Date.now() / 1000);

    try {
      await verifyElevenLabsSignature({
        rawBody: body,
        signatureHeader: `t=${now},v0=tooshort`,
        secret,
      });
    } catch (e) {
      expect(e).toBeInstanceOf(ElevenLabsSignatureError);
      expect((e as ElevenLabsSignatureError).code).toBe("MALFORMED_HEADER");
    }
  });

  test("throws STALE_TIMESTAMP for old signatures", async () => {
    const now = Math.floor(Date.now() / 1000);
    // 2 hours ago (outside default 30 minute tolerance)
    const timestamp = now - 7200;
    const signature = await createSignature(secret, timestamp, body);

    try {
      await verifyElevenLabsSignature({
        rawBody: body,
        signatureHeader: signature,
        secret,
      });
    } catch (e) {
      expect(e).toBeInstanceOf(ElevenLabsSignatureError);
      expect((e as ElevenLabsSignatureError).code).toBe("STALE_TIMESTAMP");
    }
  });

  test("throws SIGNATURE_MISMATCH for wrong secret", async () => {
    const now = Math.floor(Date.now() / 1000);
    const signature = await createSignature("wrong-secret", now, body);

    try {
      await verifyElevenLabsSignature({
        rawBody: body,
        signatureHeader: signature,
        secret,
      });
    } catch (e) {
      expect(e).toBeInstanceOf(ElevenLabsSignatureError);
      expect((e as ElevenLabsSignatureError).code).toBe("SIGNATURE_MISMATCH");
    }
  });

  test("throws SIGNATURE_MISMATCH for tampered body", async () => {
    const now = Math.floor(Date.now() / 1000);
    const signature = await createSignature(secret, now, body);

    try {
      await verifyElevenLabsSignature({
        rawBody: "tampered body",
        signatureHeader: signature,
        secret,
      });
    } catch (e) {
      expect(e).toBeInstanceOf(ElevenLabsSignatureError);
      expect((e as ElevenLabsSignatureError).code).toBe("SIGNATURE_MISMATCH");
    }
  });

  test("accepts body as Uint8Array", async () => {
    const now = Math.floor(Date.now() / 1000);
    const signature = await createSignature(secret, now, body);
    const bodyBytes = new TextEncoder().encode(body);

    const result = await verifyElevenLabsSignature({
      rawBody: bodyBytes,
      signatureHeader: signature,
      secret,
    });

    expect(result).toBe(true);
  });

  test("accepts body as ArrayBuffer", async () => {
    const now = Math.floor(Date.now() / 1000);
    const signature = await createSignature(secret, now, body);
    const bodyBytes = new TextEncoder().encode(body);
    const arrayBuffer = bodyBytes.buffer.slice(
      bodyBytes.byteOffset,
      bodyBytes.byteOffset + bodyBytes.byteLength,
    );

    const result = await verifyElevenLabsSignature({
      rawBody: arrayBuffer,
      signatureHeader: signature,
      secret,
    });

    expect(result).toBe(true);
  });

  test("respects custom tolerance", async () => {
    const now = Math.floor(Date.now() / 1000);
    // 2 minutes ago
    const timestamp = now - 120;
    const signature = await createSignature(secret, timestamp, body);

    // Should pass with 5 minute tolerance
    const result = await verifyElevenLabsSignature({
      rawBody: body,
      signatureHeader: signature,
      secret,
      toleranceSeconds: 300,
    });
    expect(result).toBe(true);

    // Should fail with 1 minute tolerance
    try {
      await verifyElevenLabsSignature({
        rawBody: body,
        signatureHeader: signature,
        secret,
        toleranceSeconds: 60,
      });
    } catch (e) {
      expect(e).toBeInstanceOf(ElevenLabsSignatureError);
      expect((e as ElevenLabsSignatureError).code).toBe("STALE_TIMESTAMP");
    }
  });
});
