/// <reference types="vite/client" />

import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { initConvexTest } from "./setup.test.js";
import { api, internal } from "./_generated/api.js";

describe("component lib", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe("createJob", () => {
    test("creates a pending transcription job", async () => {
      const t = initConvexTest();

      const jobId = await t.mutation(internal.lib.createJob, {
        requestId: "req_123",
        transcriptionId: "trans_456",
        url: "https://example.com/audio.mp3",
        options: {
          diarize: true,
        },
      });

      expect(jobId).toBeDefined();
      expect(typeof jobId).toBe("string");

      // Verify the job was created correctly
      const job = await t.run(async (ctx) => {
        return await ctx.db
          .query("transcriptionJobs")
          .withIndex("by_request_id", (q) => q.eq("requestId", "req_123"))
          .unique();
      });

      expect(job).toMatchObject({
        requestId: "req_123",
        transcriptionId: "trans_456",
        status: "pending",
        url: "https://example.com/audio.mp3",
        options: { diarize: true },
      });
    });

    test("creates a job from file (with fileName instead of url)", async () => {
      const t = initConvexTest();

      const jobId = await t.mutation(internal.lib.createJob, {
        requestId: "req_file_123",
        transcriptionId: "trans_file_456",
        fileName: "interview.mp3",
        options: {
          diarize: true,
        },
      });

      expect(jobId).toBeDefined();

      const job = await t.run(async (ctx) => {
        return await ctx.db
          .query("transcriptionJobs")
          .withIndex("by_request_id", (q) => q.eq("requestId", "req_file_123"))
          .unique();
      });

      expect(job).toMatchObject({
        requestId: "req_file_123",
        transcriptionId: "trans_file_456",
        status: "pending",
        fileName: "interview.mp3",
        options: { diarize: true },
      });
      expect(job?.url).toBeUndefined();
    });

    test("creates job with all options", async () => {
      const t = initConvexTest();

      const jobId = await t.mutation(internal.lib.createJob, {
        requestId: "req_full",
        transcriptionId: "trans_full",
        url: "https://example.com/audio.mp3",
        options: {
          languageCode: "en",
          tagAudioEvents: true,
          numSpeakers: 3,
          timestampsGranularity: "word",
          diarize: true,
          diarizationThreshold: 0.5,
          temperature: 0.7,
          seed: 12345,
          useMultiChannel: false,
          entityDetection: "pii",
          keyterms: ["hello", "world"],
          metadata: { userId: "user_123" },
        },
      });

      expect(jobId).toBeDefined();

      const job = await t.run(async (ctx) => {
        return await ctx.db
          .query("transcriptionJobs")
          .withIndex("by_request_id", (q) => q.eq("requestId", "req_full"))
          .unique();
      });

      expect(job?.options).toMatchObject({
        languageCode: "en",
        diarize: true,
        numSpeakers: 3,
      });
    });
  });

  describe("getJobByRequestId", () => {
    test("returns job by request ID", async () => {
      const t = initConvexTest();

      // Create a job first
      await t.mutation(internal.lib.createJob, {
        requestId: "req_lookup",
        transcriptionId: "trans_lookup",
        url: "https://example.com/audio.mp3",
        options: {},
      });

      const job = await t.query(api.lib.getJobByRequestId, {
        requestId: "req_lookup",
      });

      expect(job).toMatchObject({
        requestId: "req_lookup",
        transcriptionId: "trans_lookup",
        status: "pending",
      });
    });

    test("returns null for non-existent request ID", async () => {
      const t = initConvexTest();

      const job = await t.query(api.lib.getJobByRequestId, {
        requestId: "non_existent",
      });

      expect(job).toBeNull();
    });
  });

  describe("completeJob", () => {
    test("marks job as completed", async () => {
      const t = initConvexTest();

      // Create a pending job
      await t.mutation(internal.lib.createJob, {
        requestId: "req_complete",
        transcriptionId: "trans_complete",
        url: "https://example.com/audio.mp3",
        options: {},
      });

      // Complete the job
      const jobId = await t.mutation(api.lib.completeJob, {
        requestId: "req_complete",
      });

      expect(jobId).toBeDefined();

      // Verify status changed
      const job = await t.query(api.lib.getJobByRequestId, {
        requestId: "req_complete",
      });

      expect(job?.status).toBe("completed");
    });

    test("throws error for non-existent job", async () => {
      const t = initConvexTest();

      await expect(
        t.mutation(api.lib.completeJob, {
          requestId: "non_existent",
        }),
      ).rejects.toThrow("Job not found for request ID: non_existent");
    });
  });

  describe("failJob", () => {
    test("marks job as failed", async () => {
      const t = initConvexTest();

      // Create a pending job
      await t.mutation(internal.lib.createJob, {
        requestId: "req_fail",
        transcriptionId: "trans_fail",
        url: "https://example.com/audio.mp3",
        options: {},
      });

      // Fail the job
      const jobId = await t.mutation(api.lib.failJob, {
        requestId: "req_fail",
        error: "Transcription failed",
      });

      expect(jobId).toBeDefined();

      // Verify status changed
      const job = await t.query(api.lib.getJobByRequestId, {
        requestId: "req_fail",
      });

      expect(job?.status).toBe("failed");
    });

    test("throws error for non-existent job", async () => {
      const t = initConvexTest();

      await expect(
        t.mutation(api.lib.failJob, {
          requestId: "non_existent",
          error: "Some error",
        }),
      ).rejects.toThrow("Job not found for request ID: non_existent");
    });
  });

  describe("job lifecycle", () => {
    test("full job lifecycle: create -> complete", async () => {
      const t = initConvexTest();

      // Create job
      const jobId = await t.mutation(internal.lib.createJob, {
        requestId: "lifecycle_1",
        transcriptionId: "trans_lifecycle_1",
        url: "https://example.com/audio.mp3",
        options: { diarize: true },
      });

      // Verify pending
      let job = await t.query(api.lib.getJobByRequestId, {
        requestId: "lifecycle_1",
      });
      expect(job?.status).toBe("pending");

      // Complete job
      await t.mutation(api.lib.completeJob, {
        requestId: "lifecycle_1",
      });

      // Verify completed
      job = await t.query(api.lib.getJobByRequestId, {
        requestId: "lifecycle_1",
      });
      expect(job?.status).toBe("completed");
      expect(job?._id).toBe(jobId);
    });

    test("full job lifecycle: create -> fail", async () => {
      const t = initConvexTest();

      // Create job
      await t.mutation(internal.lib.createJob, {
        requestId: "lifecycle_2",
        transcriptionId: "trans_lifecycle_2",
        url: "https://example.com/audio.mp3",
        options: {},
      });

      // Verify pending
      let job = await t.query(api.lib.getJobByRequestId, {
        requestId: "lifecycle_2",
      });
      expect(job?.status).toBe("pending");

      // Fail job
      await t.mutation(api.lib.failJob, {
        requestId: "lifecycle_2",
        error: "Audio file corrupted",
      });

      // Verify failed
      job = await t.query(api.lib.getJobByRequestId, {
        requestId: "lifecycle_2",
      });
      expect(job?.status).toBe("failed");
    });

    test("multiple jobs can be created and tracked independently", async () => {
      const t = initConvexTest();

      // Create multiple jobs
      await t.mutation(internal.lib.createJob, {
        requestId: "multi_1",
        transcriptionId: "trans_multi_1",
        url: "https://example.com/audio1.mp3",
        options: {},
      });

      await t.mutation(internal.lib.createJob, {
        requestId: "multi_2",
        transcriptionId: "trans_multi_2",
        url: "https://example.com/audio2.mp3",
        options: {},
      });

      await t.mutation(internal.lib.createJob, {
        requestId: "multi_3",
        transcriptionId: "trans_multi_3",
        url: "https://example.com/audio3.mp3",
        options: {},
      });

      // Complete one, fail one, leave one pending
      await t.mutation(api.lib.completeJob, { requestId: "multi_1" });
      await t.mutation(api.lib.failJob, {
        requestId: "multi_2",
        error: "Error",
      });

      // Verify each job has correct status
      const job1 = await t.query(api.lib.getJobByRequestId, {
        requestId: "multi_1",
      });
      const job2 = await t.query(api.lib.getJobByRequestId, {
        requestId: "multi_2",
      });
      const job3 = await t.query(api.lib.getJobByRequestId, {
        requestId: "multi_3",
      });

      expect(job1?.status).toBe("completed");
      expect(job2?.status).toBe("failed");
      expect(job3?.status).toBe("pending");
    });
  });
});
