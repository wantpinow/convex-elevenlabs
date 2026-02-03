import { httpActionGeneric } from "convex/server";
import type {
  GenericActionCtx,
  GenericDataModel,
  HttpRouter,
} from "convex/server";
import type { ComponentApi } from "../component/_generated/component.js";

// ElevenLabs webhook payload type
export interface TranscriptionWebhookPayload {
  transcription_id: string;
  status: "completed" | "failed";
  // Present when status is "completed"
  text?: string;
  language_code?: string;
  language_probability?: number;
  words?: Array<{
    text: string;
    start: number;
    end: number;
    confidence: number;
    speaker?: string;
  }>;
  // Present when status is "failed"
  error?: string;
}

export class ElevenLabs {
  private readonly apiKey: string;
  private readonly webhookSecret: string;
  private readonly webhookId: string;

  constructor(
    public component: ComponentApi,
    public options: {
      apiKey?: string;
      webhookSecret?: string;
      webhookId?: string;
    } = {},
  ) {
    const apiKey = options.apiKey ?? process.env.ELEVENLABS_API_KEY;
    if (!apiKey) {
      throw new Error(
        "ELEVENLABS_API_KEY environment variable is not set. " +
          "Either set the environment variable or pass apiKey in options.",
      );
    }
    this.apiKey = apiKey;

    const webhookSecret =
      options.webhookSecret ?? process.env.ELEVENLABS_WEBHOOK_SECRET;
    if (!webhookSecret) {
      throw new Error(
        "ELEVENLABS_WEBHOOK_SECRET environment variable is not set. " +
          "Either set the environment variable or pass webhookSecret in options.",
      );
    }
    this.webhookSecret = webhookSecret;

    const webhookId = options.webhookId ?? process.env.ELEVENLABS_WEBHOOK_ID;
    if (!webhookId) {
      throw new Error(
        "ELEVENLABS_WEBHOOK_ID environment variable is not set. " +
          "Either set the environment variable or pass webhookId in options.",
      );
    }
    this.webhookId = webhookId;
  }

  // Start transcription - returns immediately, webhook fires when done
  async startTranscription(
    ctx: ActionCtx,
    args: {
      url: string;
      diarize?: boolean;
    },
  ) {
    return await ctx.runAction(this.component.lib.startTranscription, {
      apiKey: this.apiKey,
      webhookId: this.webhookId,
      ...args,
    });
  }

  /**
   * Register the ElevenLabs webhook handler.
   * Call this in your app's http.ts to handle transcription completion callbacks.
   *
   * @example
   * ```ts
   * // In your app's http.ts
   * const elevenlabs = new ElevenLabs(components.elevenlabs);
   *
   * const http = httpRouter();
   *
   * elevenlabs.registerWebhook(http, {
   *   path: "/elevenlabs/webhook",
   *   onComplete: async (ctx, result) => {
   *     await ctx.runMutation(internal.transcriptions.save, {
   *       text: result.text,
   *     });
   *   },
   * });
   *
   * export default http;
   * ```
   */
  registerWebhook(
    http: HttpRouter,
    options: {
      /** The path to register the webhook at. Defaults to "/elevenlabs/webhook" */
      path?: string;
      /** Called when a transcription completes successfully */
      onComplete?: (
        ctx: HttpActionCtx,
        result: TranscriptionWebhookPayload,
      ) => Promise<void>;
      /** Called when a transcription fails */
      onError?: (
        ctx: HttpActionCtx,
        result: TranscriptionWebhookPayload,
      ) => Promise<void>;
    },
  ) {
    const path = options.path ?? "/elevenlabs/webhook";
    const component = this.component;

    http.route({
      path,
      method: "POST",
      handler: httpActionGeneric(async (ctx, request) => {
        const payload = (await request.json()) as TranscriptionWebhookPayload;

        try {
          if (payload.status === "completed") {
            // Update job status in component's database
            await ctx.runMutation(component.lib.completeJob, {
              transcriptionId: payload.transcription_id,
            });

            // Call user's onComplete callback
            if (options.onComplete) {
              await options.onComplete(ctx, payload);
            }
          } else if (payload.status === "failed") {
            // Update job status in component's database
            await ctx.runMutation(component.lib.failJob, {
              transcriptionId: payload.transcription_id,
              error: payload.error ?? "Unknown error",
            });

            // Call user's onError callback
            if (options.onError) {
              await options.onError(ctx, payload);
            }
          }

          return new Response("OK", { status: 200 });
        } catch (error) {
          console.error("Webhook handler error:", error);
          return new Response("Internal error", { status: 500 });
        }
      }),
    });
  }
}

type ActionCtx = Pick<
  GenericActionCtx<GenericDataModel>,
  "runQuery" | "runMutation" | "runAction"
>;

type HttpActionCtx = Pick<
  GenericActionCtx<GenericDataModel>,
  "runQuery" | "runMutation" | "runAction"
>;
