/// <reference types="vite/client" />

import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { initConvexTest } from "./setup.test.js";
import { components } from "./_generated/api.js";

// Helper to create a valid ElevenLabs webhook signature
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

// Mock webhook secret - must match what's set in the test environment
const WEBHOOK_SECRET = "test-webhook-secret";

describe("HTTP webhook integration", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    // Set up environment variables for the ElevenLabs client
    process.env.ELEVENLABS_API_KEY = "test-api-key";
    process.env.ELEVENLABS_WEBHOOK_SECRET = WEBHOOK_SECRET;
    process.env.ELEVENLABS_WEBHOOK_ID = "test-webhook-id";
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  test("webhook endpoint is registered at /elevenlabs/webhook", async () => {
    const t = initConvexTest();

    // Sending any request should not 404
    const response = await t.fetch("/elevenlabs/webhook", {
      method: "POST",
      body: JSON.stringify({}),
    });

    // 401 means the endpoint exists but rejected due to missing signature
    expect(response.status).toBe(401);
  });

  test("webhook returns 401 when signature header is missing", async () => {
    const t = initConvexTest();

    const response = await t.fetch("/elevenlabs/webhook", {
      method: "POST",
      body: JSON.stringify({ type: "speech_to_text_transcription" }),
    });

    expect(response.status).toBe(401);
    const text = await response.text();
    expect(text).toBe("Missing signature");
  });

  test("webhook rejects requests with invalid signature format", async () => {
    const t = initConvexTest();

    const body = JSON.stringify({
      type: "speech_to_text_transcription",
      data: { request_id: "req_123" },
    });

    // Malformed header - missing v0
    await expect(
      t.fetch("/elevenlabs/webhook", {
        method: "POST",
        headers: {
          "elevenlabs-signature": "t=12345",
        },
        body,
      }),
    ).rejects.toThrow("Malformed ElevenLabs-Signature header");
  });

  test("webhook rejects requests with wrong signature", async () => {
    const t = initConvexTest();

    const body = JSON.stringify({
      type: "speech_to_text_transcription",
      data: { request_id: "req_123" },
    });

    const timestamp = Math.floor(Date.now() / 1000);
    // Valid format but wrong HMAC
    const wrongSignature = `t=${timestamp},v0=${"a".repeat(64)}`;

    await expect(
      t.fetch("/elevenlabs/webhook", {
        method: "POST",
        headers: {
          "elevenlabs-signature": wrongSignature,
        },
        body,
      }),
    ).rejects.toThrow("Signature mismatch");
  });

  test("webhook rejects stale signatures", async () => {
    const t = initConvexTest();

    const body = JSON.stringify({
      type: "speech_to_text_transcription",
      data: { request_id: "req_123" },
    });

    // Create signature with timestamp 2 hours ago
    const staleTimestamp = Math.floor(Date.now() / 1000) - 7200;
    const staleSignature = await createSignature(
      WEBHOOK_SECRET,
      staleTimestamp,
      body,
    );

    await expect(
      t.fetch("/elevenlabs/webhook", {
        method: "POST",
        headers: {
          "elevenlabs-signature": staleSignature,
        },
        body,
      }),
    ).rejects.toThrow("Stale or skewed signature timestamp");
  });

  test("webhook with valid signature proceeds to payload validation", async () => {
    const t = initConvexTest();

    // Valid signature but invalid payload type
    const payload = {
      type: "some_other_event_type",
      data: {},
    };
    const body = JSON.stringify(payload);

    const timestamp = Math.floor(Date.now() / 1000);
    const signature = await createSignature(WEBHOOK_SECRET, timestamp, body);

    // Passes signature verification; unusable payloads are acknowledged
    // with a 200 so ElevenLabs doesn't auto-disable the webhook
    const response = await t.fetch("/elevenlabs/webhook", {
      method: "POST",
      headers: {
        "elevenlabs-signature": signature,
      },
      body,
    });
    expect(response.status).toBe(200);
  });

  test("webhook_error payloads are acknowledged with 200", async () => {
    const t = initConvexTest();

    const payload = {
      type: "webhook_error",
      data: { request_id: "non_existent_job" },
    };
    const body = JSON.stringify(payload);

    const timestamp = Math.floor(Date.now() / 1000);
    const signature = await createSignature(WEBHOOK_SECRET, timestamp, body);

    const response = await t.fetch("/elevenlabs/webhook", {
      method: "POST",
      headers: {
        "elevenlabs-signature": signature,
      },
      body,
    });
    expect(response.status).toBe(200);
  });

  test("webhook_error with top-level request_id fails the pending job", async () => {
    const t = initConvexTest();

    await t.mutation(
      // createJob is internal to the component; fine to call from tests
      (components.elevenlabs.lib as any).createJob,
      {
        requestId: "req_concurrency",
        transcriptionId: "tr_1",
        url: "https://example.com/a.mp3",
        options: {},
      },
    );

    // Shape of a real ElevenLabs error delivery
    const payload = {
      type: "webhook_error",
      event_timestamp: null,
      error_message: "Too many concurrent requests.",
      request_id: "req_concurrency",
      webhook_metadata: { foo: "bar" },
    };
    const body = JSON.stringify(payload);

    const timestamp = Math.floor(Date.now() / 1000);
    const signature = await createSignature(WEBHOOK_SECRET, timestamp, body);

    const response = await t.fetch("/elevenlabs/webhook", {
      method: "POST",
      headers: {
        "elevenlabs-signature": signature,
      },
      body,
    });
    expect(response.status).toBe(200);

    const job = await t.query(components.elevenlabs.lib.getJobByRequestId, {
      requestId: "req_concurrency",
    });
    expect(job?.status).toBe("failed");
  });

  test("webhook with valid signature and payload type checks for job", async () => {
    const t = initConvexTest();

    // Valid signature and valid payload type, but job doesn't exist
    const payload = {
      type: "speech_to_text_transcription",
      data: {
        request_id: "non_existent_job",
        transcription: {
          language_code: "en",
          language_probability: 0.99,
          text: "Test",
          words: [],
        },
      },
    };
    const body = JSON.stringify(payload);

    const timestamp = Math.floor(Date.now() / 1000);
    const signature = await createSignature(WEBHOOK_SECRET, timestamp, body);

    // Unknown jobs are logged and acknowledged rather than failing
    const response = await t.fetch("/elevenlabs/webhook", {
      method: "POST",
      headers: {
        "elevenlabs-signature": signature,
      },
      body,
    });
    expect(response.status).toBe(200);
  });
});
