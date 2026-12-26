
import { Queue } from "bullmq";
import Redis from "ioredis";

export interface EventPhotoIndexingJobData {
  eventId: string;
  photoId: string;
  storageKey: string;
}

export const EVENT_PHOTO_QUEUE_NAME = "event-photo-indexing";

const redisUrl =
  process.env.REDIS_URL ?? "redis://127.0.0.1:6379";

// Shared Redis connection configuration.
export const getBullMqConnection = (): Redis => {
  return new Redis(redisUrl, {
    maxRetriesPerRequest: null,
  });
};

const redisConnection = getBullMqConnection();

export const eventPhotoQueue = new Queue<EventPhotoIndexingJobData>(
  EVENT_PHOTO_QUEUE_NAME,
  {
    connection: redisConnection,
  }
);

export const enqueueEventPhotoIndexing = async (
  data: EventPhotoIndexingJobData
): Promise<void> => {
  const jobId = `event-photo-${data.photoId}`;

  // Check whether a job already exists for this photo.
  const existingJob = await eventPhotoQueue.getJob(jobId);

  if (existingJob) {
    const state = await existingJob.getState();

    // A failed job can be retried.
    if (state === "failed") {
      await existingJob.retry();
      console.log(`[EventPhotoQueue] Retrying job ${jobId}`);
      return;
    }

    // A completed job should not be processed again.
    // Remove it only when the database has not recorded INDEXED
    // and a new indexing attempt is required.
    if (state === "completed") {
      await existingJob.remove();
    } else {
      // Waiting, active, delayed, etc.
      // The existing job will handle this photo.
      console.log(
        `[EventPhotoQueue] Job ${jobId} already exists (${state})`
      );
      return;
    }
  }

  // Create a new job if one does not exist.
  await eventPhotoQueue.add("index-event-photo", data, {
    jobId,
    attempts: 3,

    backoff: {
      type: "exponential",
      delay: 5000,
    },

    removeOnComplete: {
      count: 1000,
    },

    removeOnFail: {
      count: 5000,
    },
  });

  console.log(`[EventPhotoQueue] Job ${jobId} added`);
};
