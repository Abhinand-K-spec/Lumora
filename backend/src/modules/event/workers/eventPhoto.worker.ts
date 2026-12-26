import { Worker, type Job } from "bullmq";
import sharp from "sharp";

import { r2StorageService } from "../../../shared/services/R2StorageService.js";
import { EventPhotoRepository } from "../repositories/EventPhotoRepository.js";
import { AiFaceClient } from "../services/AiFaceClient.js";

import {
  EVENT_PHOTO_QUEUE_NAME,
  getBullMqConnection,
  type EventPhotoIndexingJobData,
} from "../queue/eventPhoto.queue.js";

const AI_MAX_DIMENSION = 2048;

const eventPhotoRepository = new EventPhotoRepository();
const aiFaceClient = new AiFaceClient();

let workerInstance: Worker<EventPhotoIndexingJobData> | null = null;

async function processEventPhotoJob(
  job: Job<EventPhotoIndexingJobData>
): Promise<void> {
  const { eventId, photoId, storageKey } = job.data;

  try {
    // 1. Mark photo as processing.
    await eventPhotoRepository.updateProcessingStatus(
      photoId,
      "PROCESSING"
    );

    // 2. Download original image from R2.
    const originalBuffer =
      await r2StorageService.getObjectBuffer(storageKey);

    // 3. Prepare a temporary AI-friendly image.
    // The original image in R2 remains untouched.
    const aiReadyBuffer = await sharp(originalBuffer)
      .rotate()
      .resize(AI_MAX_DIMENSION, AI_MAX_DIMENSION, {
        fit: "inside",
        withoutEnlargement: true,
      })
      .jpeg({ quality: 90 })
      .toBuffer();

    // 4. Send image to FastAPI AI service.
    const indexResult = await aiFaceClient.indexEventPhoto(
      eventId,
      photoId,
      aiReadyBuffer,
      "image/jpeg",
      `${photoId}.jpg`
    );

    // 5. Mark photo as successfully indexed.
    await eventPhotoRepository.updateProcessingStatus(
      photoId,
      "INDEXED",
      indexResult.faces_indexed
    );

    console.log(
      `[EventPhotoWorker] Photo ${photoId} indexed successfully. Faces: ${indexResult.faces_indexed}`
    );
  } catch (error: unknown) {
    const message =
      error instanceof Error
        ? error.message
        : "Failed to index event photo";

    // BullMQ increments attemptsMade after a failed attempt.
    const maxAttempts = job.opts.attempts ?? 1;
    const isFinalAttempt = job.attemptsMade + 1 >= maxAttempts;

    console.error(
      `[EventPhotoWorker] Photo ${photoId} failed. ` +
        `Attempt ${job.attemptsMade + 1}/${maxAttempts}: ${message}`
    );

    // Only mark FAILED when all retry attempts are exhausted.
    if (isFinalAttempt) {
      await eventPhotoRepository.updateProcessingStatus(
        photoId,
        "FAILED",
        undefined,
        message
      );
    }

    // Rethrow so BullMQ can perform its retry.
    throw error;
  }
}

export function startEventPhotoWorker(): Worker<EventPhotoIndexingJobData> {
  if (workerInstance) {
    return workerInstance;
  }

  workerInstance = new Worker<EventPhotoIndexingJobData>(
    EVENT_PHOTO_QUEUE_NAME,
    processEventPhotoJob,
    {
      connection: getBullMqConnection(),
      concurrency: 2,
    }
  );

  workerInstance.on("completed", (job) => {
    console.log(
      `[EventPhotoWorker] Job ${job.id} completed successfully`
    );
  });

  workerInstance.on("failed", (job, error) => {
    console.error(
      `[EventPhotoWorker] Job ${job?.id ?? "unknown"} failed:`,
      error.message
    );
  });

  console.log(
    "[EventPhotoWorker] Started with concurrency: 2"
  );

  return workerInstance;
}

export async function stopEventPhotoWorker(): Promise<void> {
  if (workerInstance) {
    await workerInstance.close();
    workerInstance = null;
  }
}
