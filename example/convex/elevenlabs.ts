import { action } from "./_generated/server.js";
import { components } from "./_generated/api.js";
import { ElevenLabs } from "convex-elevenlabs";
import { v } from "convex/values";

// Create the client once - it reads ELEVENLABS_API_KEY from process.env
const elevenlabs = new ElevenLabs(components.elevenlabs);

export const transcribe = action({
  args: {
    url: v.string(),
    diarize: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    return await elevenlabs.transcribeAudio(
      ctx,
      {
        url: args.url,
        diarize: args.diarize,
      },
      {
        onComplete: (transcription) => {
          console.log("running from client code");
          console.log(transcription);
        },
      },
    );
  },
});
