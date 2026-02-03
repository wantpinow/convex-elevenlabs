import type { GenericActionCtx, GenericDataModel } from "convex/server";
import type { ComponentApi } from "../component/_generated/component.js";

export class ElevenLabs {
  private readonly apiKey: string;

  constructor(
    public component: ComponentApi,
    public options: {
      apiKey?: string;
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
  }

  async transcribeAudio(
    ctx: ActionCtx,
    args: {
      url: string;
      diarize?: boolean;
    },
    options?: {
      onComplete: (transcription: any) => void;
    },
  ) {
    const result = await ctx.runAction(this.component.lib.transcribeAudio, {
      apiKey: this.apiKey,
      ...args,
    });
    options?.onComplete(result);
    return result;
  }
}

type ActionCtx = Pick<
  GenericActionCtx<GenericDataModel>,
  "runQuery" | "runMutation" | "runAction"
>;
