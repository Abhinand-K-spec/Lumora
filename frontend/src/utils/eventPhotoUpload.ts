import eventService from "../services/eventService";
import { uploadToR2 } from "./R2Upload";

import type {
  EventPhotoMimeType,
  EventPhotoUploadUrl,
  LocalEventPhotoUpload,
  CreateEventPhotoUploadInput,
} from "../types/event.types";

// Configuration

const BATCH_SIZE = 50;

const UPLOAD_CONCURRENCY = 5;

const MAX_EVENT_FILE_SIZE = 5 * 1024 * 1024 * 1024;

const ALLOWED_IMAGE_TYPES = new Set<string>([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

// Interfaces

export interface BulkEventPhotoUploadOptions {
  onPhotoUpdate?: (
    id: string,
    updates: Partial<LocalEventPhotoUpload>
  ) => void;

  signal?: AbortSignal;
}

export interface BulkEventPhotoUploadResult {
  totalFiles: number;
  successful: number;
  failed: number;
  photos: LocalEventPhotoUpload[];
}

interface PreparedEventPhotoUpload {
  photo: LocalEventPhotoUpload;
  upload: EventPhotoUploadUrl;
}

// Validate individual event photo

export function validateEventPhoto(file: File): void {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    throw new Error(
      "Only JPEG, PNG, and WebP images are supported"
    );
  }

  if (file.size <= 0) {
    throw new Error("The selected image is empty");
  }

  if (file.size > MAX_EVENT_FILE_SIZE) {
    throw new Error(
      "Each event photo must not exceed 5 GiB"
    );
  }
}

// Initialize local photo upload records

export function createLocalPhotoUploads(
  files: File[]
): LocalEventPhotoUpload[] {
  return files.map((file) => {
    const photo: LocalEventPhotoUpload = {
      id: crypto.randomUUID(),
      file,
      progress: 0,
      status: "QUEUED",
      r2Uploaded: false,
    };

    try {
      validateEventPhoto(file);
    } catch (error) {
      photo.status = "FAILED";
      photo.failureStage = "VALIDATION";

      photo.error =
        error instanceof Error
          ? error.message
          : "Invalid image";
    }

    return photo;
  });
}

// Split items into smaller batches

function splitIntoBatches<T>(
  items: T[],
  batchSize: number
): T[][] {
  if (!Number.isInteger(batchSize) || batchSize <= 0) {
    throw new Error("Invalid batch size");
  }

  const batches: T[][] = [];

  for (let i = 0; i < items.length; i += batchSize) {
    batches.push(items.slice(i, i + batchSize));
  }

  return batches;
}

// Prepare metadata for presigned URL generation

function createUploadMetadata(
  file: File
): CreateEventPhotoUploadInput {
  validateEventPhoto(file);

  return {
    originalFilename: file.name,
    mimeType: file.type as EventPhotoMimeType,
    fileSize: file.size,
  };
}

// Update local photo state and notify the caller

function updatePhoto(
  photo: LocalEventPhotoUpload,
  updates: Partial<LocalEventPhotoUpload>,
  options: BulkEventPhotoUploadOptions
): void {
  Object.assign(photo, updates);

  options.onPhotoUpdate?.(photo.id, updates);
}

// Request batch presigned URLs

async function prepareBatchUploads(
  eventId: string,
  photos: LocalEventPhotoUpload[],
  options: BulkEventPhotoUploadOptions
): Promise<PreparedEventPhotoUpload[]> {
  if (photos.length === 0) {
    return [];
  }

  try {
    options.signal?.throwIfAborted();

    for (const photo of photos) {
      updatePhoto(
        photo,
        {
          status: "PREPARING",
          progress: 0,
          error: undefined,
          failureStage: undefined,
        },
        options
      );
    }

    const response =
      await eventService.createBatchEventPhotoUpload(
        eventId,
        {
          files: photos.map((photo) =>
            createUploadMetadata(photo.file)
          ),
        }
      );

    const { uploads } = response.data.data;

    if (
      !Array.isArray(uploads) ||
      uploads.length !== photos.length
    ) {
      throw new Error(
        "Invalid batch upload response from server"
      );
    }

    const preparedPhotos = photos.map((photo, index) => {
      const upload = uploads[index];

      if (
        !upload?.photoId ||
        !upload?.uploadUrl ||
        !upload?.storageKey
      ) {
        throw new Error(
          "Invalid presigned upload details"
        );
      }

      return {
        photo,
        upload,
      };
    });

    for (const { photo, upload } of preparedPhotos) {
      updatePhoto(
        photo,
        {
          photoId: upload.photoId,
        },
        options
      );
    }

    return preparedPhotos;
  } catch (error) {
    const message = options.signal?.aborted
      ? "Upload cancelled"
      : error instanceof Error
        ? error.message
        : "Failed to prepare photo uploads";

    for (const photo of photos) {
      updatePhoto(
        photo,
        {
          status: "FAILED",
          error: message,
          failureStage: "PREPARATION",
        },
        options
      );
    }

    return [];
  }
}

// Upload an individual photo directly to Cloudflare R2

async function uploadPreparedPhoto(
  prepared: PreparedEventPhotoUpload,
  options: BulkEventPhotoUploadOptions
): Promise<boolean> {
  const { photo, upload } = prepared;

  try {
    options.signal?.throwIfAborted();

    updatePhoto(
      photo,
      {
        status: "UPLOADING",
        progress: 0,
        error: undefined,
        failureStage: undefined,
      },
      options
    );

    await uploadToR2(
      upload.uploadUrl,
      photo.file,
      {
        signal: options.signal,

        onProgress: (progress) => {
          updatePhoto(
            photo,
            { progress },
            options
          );
        },
      }
    );

    updatePhoto(
      photo,
      {
        status: "VERIFYING",
        progress: 100,
        r2Uploaded: true,
        failureStage: undefined,
      },
      options
    );

    return true;
  } catch (error) {
    updatePhoto(
      photo,
      {
        status: "FAILED",
        failureStage: "UPLOAD",

        error: options.signal?.aborted
          ? "Upload cancelled"
          : error instanceof Error
            ? error.message
            : "Failed to upload photo",
      },
      options
    );

    return false;
  }
}

// Upload prepared photos with controlled concurrency

async function uploadPreparedBatch(
  preparedPhotos: PreparedEventPhotoUpload[],
  options: BulkEventPhotoUploadOptions
): Promise<PreparedEventPhotoUpload[]> {
  const successfulUploads: PreparedEventPhotoUpload[] = [];

  const chunks = splitIntoBatches(
    preparedPhotos,
    UPLOAD_CONCURRENCY
  );

  for (const chunk of chunks) {
    const results = await Promise.all(
      chunk.map(async (prepared) => {
        const success = await uploadPreparedPhoto(
          prepared,
          options
        );

        return {
          prepared,
          success,
        };
      })
    );

    for (const result of results) {
      if (result.success) {
        successfulUploads.push(result.prepared);
      }
    }
  }

  return successfulUploads;
}

// Verify uploaded photos and trigger background AI indexing

async function completePreparedBatch(
  eventId: string,
  photos: LocalEventPhotoUpload[],
  options: BulkEventPhotoUploadOptions
): Promise<void> {
  if (photos.length === 0) {
    return;
  }

  try {
    const photoIds = photos.map((photo) => {
      if (!photo.photoId) {
        throw new Error("Missing backend photo ID");
      }

      return photo.photoId;
    });

    const response =
      await eventService.completeBatchEventPhotoUpload(
        eventId,
        { photoIds }
      );

    const { results } = response.data.data;

    if (!Array.isArray(results)) {
      throw new Error(
        "Invalid batch completion response"
      );
    }

    const resultMap = new Map(
      results.map((result) => [
        result.photoId,
        result,
      ])
    );

    for (const photo of photos) {
      const result = resultMap.get(photo.photoId!);

      if (result?.success) {
        updatePhoto(
          photo,
          {
            status: "COMPLETED",
            progress: 100,
            r2Uploaded: true,
            error: undefined,
            failureStage: undefined,
          },
          options
        );
      } else {
        updatePhoto(
          photo,
          {
            status: "FAILED",
            failureStage: "COMPLETION",
            error:
              result?.error ??
              "Unable to verify uploaded photo",
          },
          options
        );
      }
    }
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Batch completion failed";

    for (const photo of photos) {
      updatePhoto(
        photo,
        {
          status: "FAILED",
          failureStage: "COMPLETION",
          error: message,
        },
        options
      );
    }
  }
}

// Generate final upload summary

function createUploadResult(
  photos: LocalEventPhotoUpload[]
): BulkEventPhotoUploadResult {
  return {
    totalFiles: photos.length,

    successful: photos.filter(
      (photo) => photo.status === "COMPLETED"
    ).length,

    failed: photos.filter(
      (photo) => photo.status === "FAILED"
    ).length,

    photos,
  };
}

// Main bulk event photo upload orchestration

export async function uploadEventPhotos(
    eventId: string,
    localPhotos: LocalEventPhotoUpload[],
    options: BulkEventPhotoUploadOptions = {}
  ): Promise<BulkEventPhotoUploadResult> {
    const photos = localPhotos.map((photo) => ({
      ...photo,
    }));
  
    const queuedPhotos = photos.filter(
      (photo) => photo.status === "QUEUED"
    );
  
    const batches = splitIntoBatches(
      queuedPhotos,
      BATCH_SIZE
    );
  
    for (const batch of batches) {
      if (options.signal?.aborted) {
        break;
      }
  
      const chunks = splitIntoBatches(
        batch,
        UPLOAD_CONCURRENCY
      );
  
      const uploadedPhotos: LocalEventPhotoUpload[] = [];
  
      for (const chunk of chunks) {
        if (options.signal?.aborted) {
          break;
        }
  
        // Generate URLs immediately before uploading
  
        const preparedPhotos = await prepareBatchUploads(
          eventId,
          chunk,
          options
        );
  
        if (preparedPhotos.length === 0) {
          continue;
        }
  
        // Upload photos concurrently
  
        const successfulUploads =
          await uploadPreparedBatch(
            preparedPhotos,
            options
          );
  
        // Collect successfully uploaded photos
  
        uploadedPhotos.push(
          ...successfulUploads.map(({ photo }) => photo)
        );
      }
  
      // Complete successful uploads even after cancellation
  
      await completePreparedBatch(
        eventId,
        uploadedPhotos,
        options
      );
    }
  
    // Handle remaining queued photos after cancellation
  
    if (options.signal?.aborted) {
      for (const photo of photos) {
        if (photo.status === "QUEUED") {
          updatePhoto(
            photo,
            {
              status: "FAILED",
              failureStage: "PREPARATION",
              error: "Upload cancelled",
            },
            options
          );
        }
      }
    }
  
    return createUploadResult(photos);
  }

// Recover failed photos using existing backend photo IDs

export async function retryFailedEventPhotos(
    eventId: string,
    localPhotos: LocalEventPhotoUpload[],
    options: BulkEventPhotoUploadOptions = {}
  ): Promise<BulkEventPhotoUploadResult> {
    const photos = localPhotos.map((photo) => ({
      ...photo,
    }));
  
    // Only recover failed photos with existing backend IDs
  
    const recoverablePhotos = photos.filter(
      (photo) =>
        photo.status === "FAILED" &&
        photo.failureStage !== "VALIDATION" &&
        Boolean(photo.photoId)
    );
  
    const batches = splitIntoBatches(
      recoverablePhotos,
      BATCH_SIZE
    );
  
    for (const batch of batches) {
      if (options.signal?.aborted) {
        break;
      }
  
      const chunks = splitIntoBatches(
        batch,
        UPLOAD_CONCURRENCY
      );
  
      for (const chunk of chunks) {
        if (options.signal?.aborted) {
          break;
        }
  
        // Recover a maximum of five photos concurrently
  
        const results = await Promise.all(
          chunk.map(async (photo) => {
            const recovered = await recoverFailedPhoto(
              eventId,
              photo,
              options
            );
  
            return {
              photo,
              recovered,
            };
          })
        );
  
        // Collect successfully recovered photos
  
        const recoveredPhotos = results
          .filter((result) => result.recovered)
          .map((result) => result.photo);
  
        // Verify recovered photos and enqueue AI indexing
  
        await completePreparedBatch(
          eventId,
          recoveredPhotos,
          options
        );
      }
    }
  
    return createUploadResult(photos);
  }


async function recoverFailedPhoto(
    eventId: string,
    photo: LocalEventPhotoUpload,
    options: BulkEventPhotoUploadOptions
  ): Promise<boolean> {
    const photoId = photo.photoId;
  
    if (!photoId) {
      return false;
    }
  
    try {
      options.signal?.throwIfAborted();
  
      updatePhoto(
        photo,
        {
          status: "PREPARING",
          error: undefined,
        },
        options
      );
  
      // Request recovery details from the backend
  
      const response =
        await eventService.renewEventPhotoUploadUrl(
          eventId,
          photoId
        );
  
      const result = response.data.data;
  
      // Case 1: The original photo already exists
  
      if (result.status === "ALREADY_UPLOADED") {
        if (result.photoId !== photoId) {
          throw new Error("Invalid recovery photo ID");
        }
  
        updatePhoto(
          photo,
          {
            status: "VERIFYING",
            progress: 100,
            r2Uploaded: true,
            error: undefined,
            failureStage: undefined,
          },
          options
        );
  
        return true;
      }
  
      // Case 2: The original photo needs to be uploaded
  
      if (result.status === "UPLOAD_REQUIRED") {
        const { upload } = result;
  
        if (
          !upload?.uploadUrl ||
          !upload.storageKey ||
          upload.photoId !== photoId
        ) {
          throw new Error("Invalid renewed upload details");
        }
  
        updatePhoto(
          photo,
          {
            r2Uploaded: false,
            progress: 0,
          },
          options
        );
  
        return await uploadPreparedPhoto(
          {
            photo,
            upload,
          },
          options
        );
      }
  
      throw new Error("Invalid upload recovery response");
    } catch (error) {
      updatePhoto(
        photo,
        {
          status: "FAILED",
          failureStage: "PREPARATION",
  
          error: options.signal?.aborted
            ? "Upload cancelled"
            : error instanceof Error
              ? error.message
              : "Unable to recover failed upload",
        },
        options
      );
  
      return false;
    }
  }