import { httpRouter } from "convex/server";
import { ElevenLabs } from "convex-elevenlabs";
import { components } from "./_generated/api";

const http = httpRouter();

// Create the client once - it reads ELEVENLABS_API_KEY from process.env
const elevenlabs = new ElevenLabs(components.elevenlabs);

// Register the ElevenLabs webhook handler
elevenlabs.registerWebhook(http, {
  path: "/elevenlabs/webhook",
  onComplete: async (ctx, result) => {
    console.log("Transcription completed:", result);

    // Example: save to your own table
    // await ctx.runMutation(internal.transcriptions.save, {
    //   jobId: result.job._id,
    //   text: result.transcription.text,
    // });
  },
  onError: async (ctx, result) => {
    console.error("Transcription failed:", result);
  },
});

export default http;
