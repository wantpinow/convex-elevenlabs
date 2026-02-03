import { v, type Infer } from "convex/values";
import {
  action,
  mutation,
  internalMutation,
  query,
} from "./_generated/server.js";
import { internal } from "./_generated/api.js";
import type { SpeechToTextWebhookResponseModel } from "../types.js";
import { vTranscriptionModelId, vTranscriptionOptions } from "../validators.js";

const ELEVENLABS_API_BASE = "https://api.elevenlabs.io/v1";

// Helper to build transcription options for API request
function buildTranscriptionOptions(
  opts: Infer<typeof vTranscriptionOptions>,
): Record<string, string> {
  return {
    ...(opts.languageCode !== undefined && {
      language_code: opts.languageCode,
    }),
    ...(opts.tagAudioEvents !== undefined && {
      tag_audio_events: String(opts.tagAudioEvents),
    }),
    ...(opts.numSpeakers !== undefined && {
      num_speakers: String(opts.numSpeakers),
    }),
    ...(opts.timestampsGranularity !== undefined && {
      timestamps_granularity: opts.timestampsGranularity,
    }),
    ...(opts.diarize !== undefined && {
      diarize: String(opts.diarize),
    }),
    ...(opts.diarizationThreshold !== undefined && {
      diarization_threshold: String(opts.diarizationThreshold),
    }),
    ...(opts.temperature !== undefined && {
      temperature: String(opts.temperature),
    }),
    ...(opts.seed !== undefined && {
      seed: String(opts.seed),
    }),
    ...(opts.useMultiChannel !== undefined && {
      use_multi_channel: String(opts.useMultiChannel),
    }),
    ...(opts.entityDetection !== undefined && {
      entity_detection: Array.isArray(opts.entityDetection)
        ? JSON.stringify(opts.entityDetection)
        : opts.entityDetection,
    }),
    ...(opts.keyterms !== undefined && {
      keyterms: JSON.stringify(opts.keyterms),
    }),
    ...(opts.metadata !== undefined && {
      webhook_metadata: JSON.stringify(opts.metadata),
    }),
  };
}

async function elevenlabsTranscriptionRequest(
  apiKey: string,
  webhookId: string,
  modelId: string,
  source: { url: string } | { file: ArrayBuffer; fileName: string },
  transcriptionOptions: Record<string, string>,
): Promise<SpeechToTextWebhookResponseModel> {
  const formData = new FormData();

  // Add the source (either URL or file)
  if ("url" in source) {
    formData.append("cloud_storage_url", source.url);
  } else {
    const blob = new Blob([source.file]);
    formData.append("file", blob, source.fileName);
  }

  // Add required fields
  formData.append("model_id", modelId);
  formData.append("webhook", "true");
  formData.append("webhook_id", webhookId);

  // Add transcription options
  for (const [key, value] of Object.entries(transcriptionOptions)) {
    formData.append(key, value);
  }

  const response = await fetch(`${ELEVENLABS_API_BASE}/speech-to-text`, {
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

  return (await response.json()) as SpeechToTextWebhookResponseModel;
}

// Start async transcription (returns immediately, webhook fires when done)
// Accepts either a URL or file bytes (but not both)
export const startTranscription = action({
  args: {
    apiKey: v.string(),
    webhookId: v.string(),
    // Source: either url OR file+fileName (exactly one required)
    url: v.optional(v.string()),
    file: v.optional(v.bytes()),
    fileName: v.optional(v.string()),
    modelId: vTranscriptionModelId,
    options: vTranscriptionOptions,
  },
  returns: v.object({
    jobId: v.string(),
  }),
  handler: async (ctx, args) => {
    // Validate: exactly one of url or file must be provided
    const hasUrl = args.url !== undefined;
    const hasFile = args.file !== undefined;

    if (hasUrl && hasFile) {
      throw new Error(
        "Cannot provide both 'url' and 'file'. Choose one source.",
      );
    }
    if (!hasUrl && !hasFile) {
      throw new Error("Must provide either 'url' or 'file' as source.");
    }
    if (hasFile && !args.fileName) {
      throw new Error("'fileName' is required when providing 'file'.");
    }

    const opts = args.options;
    const transcriptionOptions = buildTranscriptionOptions(opts);

    // Build source object
    const source = hasUrl
      ? { url: args.url! }
      : { file: args.file!, fileName: args.fileName! };

    const response = await elevenlabsTranscriptionRequest(
      args.apiKey,
      args.webhookId,
      args.modelId,
      source,
      transcriptionOptions,
    );

    if (!response.transcription_id) {
      throw new Error("Transcription ID not found in response");
    }

    // Store the job in our database
    const jobId = (await ctx.runMutation(internal.lib.createJob, {
      requestId: response.request_id,
      transcriptionId: response.transcription_id,
      url: args.url,
      fileName: args.fileName,
      options: args.options,
    })) as string;

    return {
      jobId,
    };
  },
});

// Internal: create a pending job
export const createJob = internalMutation({
  args: {
    requestId: v.string(),
    transcriptionId: v.string(),
    url: v.optional(v.string()),
    fileName: v.optional(v.string()),
    options: vTranscriptionOptions,
  },
  returns: v.string(),
  handler: async (ctx, args) => {
    const jobId = await ctx.db.insert("transcriptionJobs", {
      requestId: args.requestId,
      transcriptionId: args.transcriptionId,
      status: "pending",
      url: args.url,
      fileName: args.fileName,
      options: args.options,
    });
    return jobId;
  },
});

// Mark job as completed (called by webhook handler)
export const completeJob = mutation({
  args: {
    requestId: v.string(),
  },
  handler: async (ctx, args) => {
    const job = await ctx.db
      .query("transcriptionJobs")
      .withIndex("by_request_id", (q) => q.eq("requestId", args.requestId))
      .unique();

    if (!job) {
      throw new Error(`Job not found for request ID: ${args.requestId}`);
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
    requestId: v.string(),
    error: v.string(),
  },
  handler: async (ctx, args) => {
    const job = await ctx.db
      .query("transcriptionJobs")
      .withIndex("by_request_id", (q) => q.eq("requestId", args.requestId))
      .unique();

    if (!job) {
      throw new Error(`Job not found for request ID: ${args.requestId}`);
    }

    await ctx.db.patch(job._id, {
      status: "failed",
    });

    return job._id;
  },
});

// internal apis
export const getJobByRequestId = query({
  args: {
    requestId: v.string(),
  },
  returns: v.any(),
  handler: async (ctx, args) => {
    return await ctx.db
      .query("transcriptionJobs")
      .withIndex("by_request_id", (q) => q.eq("requestId", args.requestId))
      .unique();
  },
});
