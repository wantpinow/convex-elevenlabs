import { v, type Infer } from "convex/values";

export const vTranscriptionModelId = v.union(
  v.literal("scribe_v1"),
  v.literal("scribe_v2"),
);

export type TranscriptionModelId = Infer<typeof vTranscriptionModelId>;

export const vTranscriptionOptions = v.object({
  diarize: v.optional(v.boolean()),
  metadata: v.any(),
});

export type TranscriptionOptions<
  T extends Record<string, unknown> | null = null,
> = Omit<Infer<typeof vTranscriptionOptions>, "metadata"> & {
  metadata: T;
};
