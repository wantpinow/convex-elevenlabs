import { v } from "convex/values";
import {
  action,
  mutation,
  internalMutation,
  internalQuery,
} from "./_generated/server.js";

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

// Async transcription response type
interface StartTranscriptionResponse {
  request_id: string;
  transcription_id: string;
  message: string;
}

// Start async transcription (returns immediately, webhook fires when done)
export const startTranscription = action({
  args: {
    apiKey: v.string(),
    webhookId: v.string(),
    url: v.string(),
    diarize: v.optional(v.boolean()),
  },
  returns: v.object({
    jobId: v.string(),
    requestId: v.string(),
    transcriptionId: v.string(),
  }),
  handler: async (ctx, args) => {
    const response = (await elevenlabsRequest(args.apiKey, "/speech-to-text", {
      model_id: "scribe_v1",
      cloud_storage_url: args.url,
      webhook: "true",
      webhook_id: args.webhookId,
      ...(args.diarize !== undefined && { diarize: String(args.diarize) }),
    })) as StartTranscriptionResponse;

    console.log("response", response);

    // Store the job in our database
    const jobId = (await ctx.runMutation(internal.lib.createJob, {
      requestId: response.request_id,
      transcriptionId: response.transcription_id,
      url: args.url,
      options: {
        diarize: args.diarize,
      },
    })) as string;

    return {
      jobId,
      requestId: response.request_id,
      transcriptionId: response.transcription_id,
    };
  },
});

// Internal: create a pending job
export const createJob = internalMutation({
  args: {
    requestId: v.string(),
    transcriptionId: v.string(),
    url: v.string(),
    options: v.object({
      diarize: v.optional(v.boolean()),
    }),
  },
  returns: v.string(),
  handler: async (ctx, args) => {
    const jobId = await ctx.db.insert("transcriptionJobs", {
      requestId: args.requestId,
      transcriptionId: args.transcriptionId,
      status: "pending",
      url: args.url,
      options: args.options,
    });
    return jobId;
  },
});

// Mark job as completed (called by webhook handler)
export const completeJob = mutation({
  args: {
    transcriptionId: v.string(),
  },
  handler: async (ctx, args) => {
    const job = await ctx.db
      .query("transcriptionJobs")
      .withIndex("by_transcription_id", (q) =>
        q.eq("transcriptionId", args.transcriptionId),
      )
      .unique();

    if (!job) {
      throw new Error(
        `Job not found for transcription ID: ${args.transcriptionId}`,
      );
    }

    await ctx.db.patch(job._id, {
      status: "completed",
    });

    return job._id;
  },
});

// Mark job as failed (called by webhook handler)
export const failJob = mutation({
  args: {
    transcriptionId: v.string(),
    error: v.string(),
  },
  handler: async (ctx, args) => {
    const job = await ctx.db
      .query("transcriptionJobs")
      .withIndex("by_transcription_id", (q) =>
        q.eq("transcriptionId", args.transcriptionId),
      )
      .unique();

    if (!job) {
      throw new Error(
        `Job not found for transcription ID: ${args.transcriptionId}`,
      );
    }

    await ctx.db.patch(job._id, {
      status: "failed",
      error: args.error,
    });

    return job._id;
  },
});

// Internal: get job by transcription ID
export const getJobByTranscriptionId = internalQuery({
  args: {
    transcriptionId: v.string(),
  },
  returns: v.any(),
  handler: async (ctx, args) => {
    return await ctx.db
      .query("transcriptionJobs")
      .withIndex("by_transcription_id", (q) =>
        q.eq("transcriptionId", args.transcriptionId),
      )
      .unique();
  },
});

// Need to import internal API for running mutations from actions
import { internal } from "./_generated/api.js";
