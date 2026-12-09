# Changelog

## 0.1.3

- Read `request_id`, `webhook_metadata` and `error_message` from the top level
  of `webhook_error` payloads, where ElevenLabs puts them, so failed
  transcriptions mark their job failed instead of being ignored.
- `onError` callbacks now receive `error`, the reason the transcription failed.

## 0.1.2

- Webhook handler acknowledges unusable payloads (e.g. `webhook_error`, unknown
  or already-handled jobs) with a 200 instead of a 500, so ElevenLabs no longer
  auto-disables the webhook. `webhook_error` deliveries mark the job failed and
  call `onError`.

## 0.1.1

- Add `scribe_v3` to supported transcription model IDs

## 0.1.0

- Async speech-to-text transcription via ElevenLabs API
- Support for both URL and file upload sources
- Webhook handling with signature verification
- Typed metadata for tracking requests through callbacks
- Full transcription options: language, diarization, speaker detection,
  timestamps, entity detection, and more
- Integration guide for `@convex-dev/workflow`
