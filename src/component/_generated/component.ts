/* eslint-disable */
/**
 * Generated `ComponentApi` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type { FunctionReference } from "convex/server";

/**
 * A utility for referencing a Convex component's exposed API.
 *
 * Useful when expecting a parameter like `components.myComponent`.
 * Usage:
 * ```ts
 * async function myFunction(ctx: QueryCtx, component: ComponentApi) {
 *   return ctx.runQuery(component.someFile.someQuery, { ...args });
 * }
 * ```
 */
export type ComponentApi<Name extends string | undefined = string | undefined> =
  {
    lib: {
      completeJob: FunctionReference<
        "mutation",
        "internal",
        { requestId: string },
        any,
        Name
      >;
      failJob: FunctionReference<
        "mutation",
        "internal",
        { error: string; requestId: string },
        any,
        Name
      >;
      getJobByRequestId: FunctionReference<
        "query",
        "internal",
        { requestId: string },
        any,
        Name
      >;
      startTranscription: FunctionReference<
        "action",
        "internal",
        {
          apiKey: string;
          file?: ArrayBuffer;
          fileName?: string;
          modelId: "scribe_v1" | "scribe_v2" | "scribe_v3";
          options: {
            diarizationThreshold?: number;
            diarize?: boolean;
            entityDetection?:
              | "all"
              | "pii"
              | "phi"
              | "pci"
              | "other"
              | "offensive_language"
              | Array<
                  "all" | "pii" | "phi" | "pci" | "other" | "offensive_language"
                >;
            keyterms?: Array<string>;
            languageCode?: string;
            metadata?: any;
            numSpeakers?: number;
            seed?: number;
            tagAudioEvents?: boolean;
            temperature?: number;
            timestampsGranularity?: "none" | "word" | "character";
            useMultiChannel?: boolean;
          };
          url?: string;
          webhookId: string;
        },
        { jobId: string },
        Name
      >;
    };
  };
