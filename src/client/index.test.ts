/// <reference types="vite/client" />

import { describe, expect, test, vi, beforeEach, afterEach } from "vitest";
import { ElevenLabs } from "./index.js";
import { components } from "./setup.test.js";

describe("ElevenLabs client", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    // Reset environment variables
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
    vi.unstubAllGlobals();
  });

  describe("constructor", () => {
    test("throws when ELEVENLABS_API_KEY is not set", () => {
      delete process.env.ELEVENLABS_API_KEY;
      delete process.env.ELEVENLABS_WEBHOOK_SECRET;
      delete process.env.ELEVENLABS_WEBHOOK_ID;

      expect(() => new ElevenLabs(components.elevenlabs)).toThrow(
        "ELEVENLABS_API_KEY environment variable is not set",
      );
    });

    test("throws when ELEVENLABS_WEBHOOK_SECRET is not set", () => {
      process.env.ELEVENLABS_API_KEY = "test-api-key";
      delete process.env.ELEVENLABS_WEBHOOK_SECRET;
      delete process.env.ELEVENLABS_WEBHOOK_ID;

      expect(() => new ElevenLabs(components.elevenlabs)).toThrow(
        "ELEVENLABS_WEBHOOK_SECRET environment variable is not set",
      );
    });

    test("throws when ELEVENLABS_WEBHOOK_ID is not set", () => {
      process.env.ELEVENLABS_API_KEY = "test-api-key";
      process.env.ELEVENLABS_WEBHOOK_SECRET = "test-webhook-secret";
      delete process.env.ELEVENLABS_WEBHOOK_ID;

      expect(() => new ElevenLabs(components.elevenlabs)).toThrow(
        "ELEVENLABS_WEBHOOK_ID environment variable is not set",
      );
    });

    test("accepts all credentials from environment variables", () => {
      process.env.ELEVENLABS_API_KEY = "env-api-key";
      process.env.ELEVENLABS_WEBHOOK_SECRET = "env-webhook-secret";
      process.env.ELEVENLABS_WEBHOOK_ID = "env-webhook-id";

      const client = new ElevenLabs(components.elevenlabs);
      expect(client).toBeDefined();
    });

    test("accepts API key from options", () => {
      delete process.env.ELEVENLABS_API_KEY;
      process.env.ELEVENLABS_WEBHOOK_SECRET = "test-webhook-secret";
      process.env.ELEVENLABS_WEBHOOK_ID = "test-webhook-id";

      const client = new ElevenLabs(components.elevenlabs, {
        apiKey: "options-api-key",
      });
      expect(client).toBeDefined();
    });

    test("accepts webhook secret from options", () => {
      process.env.ELEVENLABS_API_KEY = "test-api-key";
      delete process.env.ELEVENLABS_WEBHOOK_SECRET;
      process.env.ELEVENLABS_WEBHOOK_ID = "test-webhook-id";

      const client = new ElevenLabs(components.elevenlabs, {
        webhookSecret: "options-webhook-secret",
      });
      expect(client).toBeDefined();
    });

    test("accepts webhook ID from options", () => {
      process.env.ELEVENLABS_API_KEY = "test-api-key";
      process.env.ELEVENLABS_WEBHOOK_SECRET = "test-webhook-secret";
      delete process.env.ELEVENLABS_WEBHOOK_ID;

      const client = new ElevenLabs(components.elevenlabs, {
        webhookId: "options-webhook-id",
      });
      expect(client).toBeDefined();
    });

    test("accepts all credentials from options", () => {
      delete process.env.ELEVENLABS_API_KEY;
      delete process.env.ELEVENLABS_WEBHOOK_SECRET;
      delete process.env.ELEVENLABS_WEBHOOK_ID;

      const client = new ElevenLabs(components.elevenlabs, {
        apiKey: "options-api-key",
        webhookSecret: "options-webhook-secret",
        webhookId: "options-webhook-id",
      });
      expect(client).toBeDefined();
    });

    test("options override environment variables", () => {
      process.env.ELEVENLABS_API_KEY = "env-api-key";
      process.env.ELEVENLABS_WEBHOOK_SECRET = "env-webhook-secret";
      process.env.ELEVENLABS_WEBHOOK_ID = "env-webhook-id";

      // Should not throw even if we provide different values in options
      const client = new ElevenLabs(components.elevenlabs, {
        apiKey: "options-api-key",
        webhookSecret: "options-webhook-secret",
        webhookId: "options-webhook-id",
      });
      expect(client).toBeDefined();
    });
  });

  describe("typed metadata", () => {
    test("client can be created with metadata type parameter", () => {
      process.env.ELEVENLABS_API_KEY = "test-api-key";
      process.env.ELEVENLABS_WEBHOOK_SECRET = "test-webhook-secret";
      process.env.ELEVENLABS_WEBHOOK_ID = "test-webhook-id";

      // This tests that the generic type parameter works at compile time
      const client = new ElevenLabs<{ userId: string; documentId: string }>(
        components.elevenlabs,
      );
      expect(client).toBeDefined();
    });

    test("client can be created without metadata type parameter", () => {
      process.env.ELEVENLABS_API_KEY = "test-api-key";
      process.env.ELEVENLABS_WEBHOOK_SECRET = "test-webhook-secret";
      process.env.ELEVENLABS_WEBHOOK_ID = "test-webhook-id";

      const client = new ElevenLabs(components.elevenlabs);
      expect(client).toBeDefined();
    });
  });

  describe("component access", () => {
    test("exposes component API", () => {
      process.env.ELEVENLABS_API_KEY = "test-api-key";
      process.env.ELEVENLABS_WEBHOOK_SECRET = "test-webhook-secret";
      process.env.ELEVENLABS_WEBHOOK_ID = "test-webhook-id";

      const client = new ElevenLabs(components.elevenlabs);
      expect(client.component).toBeDefined();
    });
  });
});
