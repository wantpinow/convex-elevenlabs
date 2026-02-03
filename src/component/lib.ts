import { v } from "convex/values";
import { action } from "./_generated/server.js";

const ELEVENLABS_API_BASE = "https://api.elevenlabs.io/v1";

async function elevenlabsRequest(
  apiKey: string,
  endpoint: string,
  body: Record<string, string>,
): Promise<unknown> {
  const formData = new FormData();
  for (const [key, value] of Object.entries(body)) {
    formData.append(key, value);
  }

  const response = await fetch(`${ELEVENLABS_API_BASE}${endpoint}`, {
    method: "POST",
    headers: {
      "xi-api-key": apiKey,
    },
    body: formData,
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`ElevenLabs API error (${response.status}): ${errorText}`);
  }

  return await response.json();
}

export const transcribeAudio = action({
  args: {
    apiKey: v.string(),
    url: v.string(),
    diarize: v.optional(v.boolean()),
  },
  returns: v.any(),
  handler: async (ctx, args) => {
    return await elevenlabsRequest(args.apiKey, "/speech-to-text", {
      model_id: "scribe_v1",
      cloud_storage_url: args.url,
      ...(args.diarize !== undefined && { diarize: String(args.diarize) }),
    });
  },
});
