import {
  SpeechToTextChunkResponseModel as SpeechToTextChunkResponseModelCamel,
  SpeechToTextWebhookResponseModel as SpeechToTextWebhookResponseModelCamel,
} from "@elevenlabs/elevenlabs-js/api";
import type { Doc } from "./component/_generated/dataModel";

type CamelToSnakeCase<S extends string> = S extends `${infer T}${infer U}`
  ? `${T extends Uppercase<T> ? "_" : ""}${Lowercase<T>}${CamelToSnakeCase<U>}`
  : S;

type DeepSnakeKeys<T> = T extends (infer U)[]
  ? DeepSnakeKeys<U>[]
  : T extends object
    ? { [K in keyof T as CamelToSnakeCase<K & string>]: DeepSnakeKeys<T[K]> }
    : T;

export type SpeechToTextChunkResponseModel =
  DeepSnakeKeys<SpeechToTextChunkResponseModelCamel>;

export type SpeechToTextWebhookResponseModel =
  DeepSnakeKeys<SpeechToTextWebhookResponseModelCamel>;

export type Job = Doc<"transcriptionJobs">;
export type FailedJob = Job & { status: "failed" };
export type CompletedJob = Job & { status: "completed" };
export type PendingJob = Job & { status: "pending" };
