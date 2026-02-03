import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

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
    // Original request params
    url: v.string(),
    options: v.object({
      diarize: v.optional(v.boolean()),
    }),
  }).index("by_request_id", ["requestId"]),
});
