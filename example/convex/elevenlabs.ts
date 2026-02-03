import { action } from "./_generated/server.js";
import { components } from "./_generated/api.js";
import { ElevenLabs } from "convex-elevenlabs";
import { v } from "convex/values";

const elevenlabs = new ElevenLabs<{ foo: string }>(components.elevenlabs);

// Start transcription from URL - returns immediately, webhook fires when done
export const startTranscription = action({
  args: {
    url: v.string(),
    diarize: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    return await elevenlabs.startTranscription(ctx, {
      url: args.url,
      modelId: "scribe_v1",
      options: {
        diarize: true,
        metadata: {
          foo: "bar",
        },
      },
    });
  },
});

// Start transcription from file - returns immediately, webhook fires when done
export const startTranscriptionFromFile = action({
  args: {
    file: v.bytes(),
    fileName: v.string(),
  },
  handler: async (ctx, args) => {
    return await elevenlabs.startTranscription(ctx, {
      file: args.file,
      fileName: args.fileName,
      modelId: "scribe_v1",
      options: {
        diarize: true,
        metadata: {
          foo: "bar",
        },
      },
    });
  },
});
