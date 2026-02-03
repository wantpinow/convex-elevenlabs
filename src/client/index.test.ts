import { describe, expect, test } from "vitest";
import { ElevenLabs } from "./index.js";
import { components } from "./setup.test.js";

describe("client tests", () => {
  test("ElevenLabs client requires API key", () => {
    const originalEnv = process.env.ELEVENLABS_API_KEY;
    delete process.env.ELEVENLABS_API_KEY;

    expect(() => new ElevenLabs(components.elevenlabs)).toThrow(
      "ELEVENLABS_API_KEY environment variable is not set",
    );

    process.env.ELEVENLABS_API_KEY = originalEnv;
  });

  test("ElevenLabs client accepts API key from options", () => {
    const client = new ElevenLabs(components.elevenlabs, {
      apiKey: "test-api-key",
    });
    expect(client).toBeDefined();
  });
});
