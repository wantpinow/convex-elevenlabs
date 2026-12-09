import { httpActionGeneric } from "convex/server";
import type {
  GenericActionCtx,
  GenericDataModel,
  HttpRouter,
} from "convex/server";
import type { ComponentApi } from "../component/_generated/component.js";
import type {
  CompletedJob,
  FailedJob,
  SpeechToTextChunkResponseModel,
} from "../types.js";
import { verifyElevenLabsSignature } from "../verify.js";
import {
  type TranscriptionModelId,
  type TranscriptionOptions,
} from "../validators.js";

export type TranscriptionCallbackPayloadCompleted<
  T extends Record<string, unknown> | undefined = undefined,
> = {
  status: "completed";
  job: CompletedJob;
  transcription: SpeechToTextChunkResponseModel;
  requestMetadata: T;
};

export type TranscriptionCallbackPayloadFailed = {
  status: "failed";
  job: FailedJob;
  /** Why it failed, e.g. ElevenLabs' `error_message` from a `webhook_error` payload */
  error: string;
};

export class ElevenLabs<
  WebhookMetadata extends Record<string, unknown> | undefined = undefined,
> {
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
  // Accepts either a URL or file bytes (but not both)
  async startTranscription(
    ctx: ActionCtx,
    args: (
      | { url: string; file?: never; fileName?: never }
      | { url?: never; file: ArrayBuffer; fileName: string }
    ) & {
      modelId: TranscriptionModelId;
      options: TranscriptionOptions<WebhookMetadata>;
    },
  ) {
    return await ctx.runAction(this.component.lib.startTranscription, {
      apiKey: this.apiKey,
      webhookId: this.webhookId,
      url: args.url,
      file: args.file,
      fileName: args.fileName,
      modelId: args.modelId,
      options: args.options,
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
        result: TranscriptionCallbackPayloadCompleted<WebhookMetadata>,
      ) => Promise<void>;
      /** Called when a transcription fails */
      onError?: (
        ctx: HttpActionCtx,
        result: TranscriptionCallbackPayloadFailed,
      ) => Promise<void>;
    },
  ) {
    const path = options.path ?? "/elevenlabs/webhook";
    const component = this.component;

    http.route({
      path,
      method: "POST",
      handler: httpActionGeneric(async (ctx, request) => {
        // verify the signature
        const signature = request.headers.get("elevenlabs-signature");
        if (!signature) {
          return new Response("Missing signature", { status: 401 });
        }
        const payloadText = await request.text();
        await verifyElevenLabsSignature({
          rawBody: payloadText,
          signatureHeader: signature,
          secret: this.webhookSecret,
        });
        const payload = JSON.parse(payloadText);

        // Once the signature is verified, never answer with a 5xx for a
        // payload we can't use: ElevenLabs auto-disables webhooks that keep
        // failing, and then every later delivery (successes included) is lost.
        // Anything we can't act on is logged and acknowledged with a 200.
        const ok = () => new Response(null, { status: 200 });

        // this is messy, but elevenlabs don't provide proper typing
        // for the webhook payload 😿
        // Transcription results nest their fields under `data`; error
        // payloads ("webhook_error") put them at the top level, e.g.
        // { type, error_message, request_id, webhook_metadata }.
        const data: {
          request_id?: string;
          transcription?: SpeechToTextChunkResponseModel;
          webhook_metadata?: WebhookMetadata;
        } = payload.data ?? {};
        const request_id: string | undefined =
          data.request_id ?? payload.request_id;
        const transcription = data.transcription;
        const webhook_metadata = (data.webhook_metadata ??
          payload.webhook_metadata) as WebhookMetadata;
        const errorMessage: string =
          typeof payload.error_message === "string"
            ? payload.error_message
            : payload.type !== "speech_to_text_transcription"
              ? `Webhook type: ${payload.type}`
              : "Invalid payload";

        if (payload.type !== "speech_to_text_transcription") {
          // e.g. "webhook_error", sent when a transcription fails
          console.warn(
            `[convex-elevenlabs] Received webhook of type "${payload.type}":`,
            payloadText.slice(0, 2000),
          );
        }
        if (!request_id) {
          console.warn(
            `[convex-elevenlabs] Ignoring webhook without request_id (type "${payload.type}")`,
          );
          return ok();
        }

        // fetch the job
        const job = await ctx.runQuery(component.lib.getJobByRequestId, {
          requestId: request_id,
        });
        if (!job) {
          console.warn(
            `[convex-elevenlabs] Ignoring webhook: job not found for request ID ${request_id}`,
          );
          return ok();
        }

        // already handled (e.g. a retried delivery)
        if (job.status !== "pending") {
          console.warn(
            `[convex-elevenlabs] Ignoring webhook: job for request ID ${request_id} is already ${job.status}`,
          );
          return ok();
        }

        // consume the response
        if (payload.type !== "speech_to_text_transcription" || !transcription) {
          await ctx.runMutation(component.lib.failJob, {
            requestId: request_id,
            error: errorMessage,
          });
          const callbackPayload = {
            status: "failed" as const,
            job: { ...job, status: "failed" as const },
            error: errorMessage,
          };
          await options.onError?.(ctx, callbackPayload);
        } else {
          await ctx.runMutation(component.lib.completeJob, {
            requestId: request_id,
          });
          const callbackPayload = {
            status: "completed" as const,
            job: { ...job, status: "completed" as const },
            transcription: transcription,
            requestMetadata: webhook_metadata,
          };
          await options.onComplete?.(ctx, callbackPayload);
        }

        return ok();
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
