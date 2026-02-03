import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { vTranscriptionOptions } from "../validators";

export default defineSchema({
  transcriptionJobs: defineTable({
    // ElevenLabs request/transcription IDs
    requestId: v.string(),
    transcriptionId: v.string(),
    // Status tracking
    status: v.union(
      v.literal("pending"),
      v.literal("completed"),
      v.literal("failed"),
    ),
    // Original request params - either url or fileName is provided
    url: v.optional(v.string()),
    fileName: v.optional(v.string()),
    options: vTranscriptionOptions,
  }).index("by_request_id", ["requestId"]),
});
