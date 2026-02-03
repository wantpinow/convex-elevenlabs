import { action } from "./_generated/server.js";
import { components } from "./_generated/api.js";
import { ElevenLabs } from "convex-elevenlabs";
import { v } from "convex/values";

// Create the client once - it reads env vars:
// - ELEVENLABS_API_KEY
// - ELEVENLABS_WEBHOOK_SECRET
// - ELEVENLABS_WEBHOOK_ID
const elevenlabs = new ElevenLabs(components.elevenlabs);

// Start transcription - returns immediately, webhook fires when done
export const startTranscription = action({
  args: {
    url: v.string(),
    diarize: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    return await elevenlabs.startTranscription(ctx, {
      url: args.url,
      diarize: args.diarize,
    });
  },
});
