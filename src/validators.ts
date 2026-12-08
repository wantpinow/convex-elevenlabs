import { v, type Infer } from "convex/values";

export const vTranscriptionModelId = v.union(
  v.literal("scribe_v1"),
  v.literal("scribe_v2"),
  v.literal("scribe_v3"),
);

export type TranscriptionModelId = Infer<typeof vTranscriptionModelId>;

export const vTimestampsGranularity = v.union(
  v.literal("none"),
  v.literal("word"),
  v.literal("character"),
);

export type TimestampsGranularity = Infer<typeof vTimestampsGranularity>;

export const vEntityDetectionCategory = v.union(
  v.literal("all"),
  v.literal("pii"),
  v.literal("phi"),
  v.literal("pci"),
  v.literal("other"),
  v.literal("offensive_language"),
);

export type EntityDetectionCategory = Infer<typeof vEntityDetectionCategory>;

export const vTranscriptionOptions = v.object({
  /** ISO-639-1 or ISO-639-3 language code. Auto-detected if not provided. */
  languageCode: v.optional(v.string()),
  /** Tag audio events like (laughter), (footsteps), etc. Default: true */
  tagAudioEvents: v.optional(v.boolean()),
  /** Max speakers in the file (up to 32). Helps predict who speaks when. */
  numSpeakers: v.optional(v.number()),
  /** Granularity of timestamps. Default: "word" */
  timestampsGranularity: v.optional(vTimestampsGranularity),
  /** Whether to annotate which speaker is talking. Default: false */
  diarize: v.optional(v.boolean()),
  /** Threshold for speaker diarization (only when diarize=true and numSpeakers=null) */
  diarizationThreshold: v.optional(v.number()),
  /** Randomness control (0.0 to 2.0). Higher = more diverse output. */
  temperature: v.optional(v.number()),
  /** For deterministic sampling (0 to 2147483647) */
  seed: v.optional(v.number()),
  /** Transcribe each audio channel independently. Max 5 channels. Default: false */
  useMultiChannel: v.optional(v.boolean()),
  /** Detect entities: "all", "pii", "phi", "pci", "other", "offensive_language" */
  entityDetection: v.optional(
    v.union(vEntityDetectionCategory, v.array(vEntityDetectionCategory)),
  ),
  /** Words/phrases to bias transcription towards (max 100 terms, each <50 chars) */
  keyterms: v.optional(v.array(v.string())),
  /** Custom metadata to include in webhook response (max 16KB, max depth 2) */
  metadata: v.optional(v.any()),
});

export type TranscriptionOptions<
  T extends Record<string, unknown> | undefined = undefined,
> = Omit<Infer<typeof vTranscriptionOptions>, "metadata"> & {
  metadata?: T;
};
