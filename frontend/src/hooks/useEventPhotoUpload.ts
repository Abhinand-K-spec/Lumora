import {
  useState,
  useRef,
  useCallback,
  useMemo,
  useEffect,
} from "react";

import {
  createLocalPhotoUploads,
  uploadEventPhotos,
  retryFailedEventPhotos,
  type BulkEventPhotoUploadResult,
} from "../utils/eventPhotoUpload";

import type {
  LocalEventPhotoUpload,
} from "../types/event.types";

// Upload statistics interface

export interface EventPhotoUploadStats {
  total: number;
  queued: number;
  preparing: number;
  uploading: number;
  verifying: number;
  completed: number;
  failed: number;
  retryable: number;
  overallProgress: number;
  totalBytes: number;
  uploadedBytes: number;
}

// Custom event photo upload hook

export function useEventPhotoUpload(eventId: string) {
  // State

  const [photos, setPhotos] = useState<
    LocalEventPhotoUpload[]
  >([]);

  const [isUploading, setIsUploading] =
    useState(false);

  const [isRetrying, setIsRetrying] =
    useState(false);

  const [error, setError] =
    useState<string | null>(null);

  // Refs

  const photosRef = useRef<LocalEventPhotoUpload[]>(
    []
  );

  useEffect(() => {
    photosRef.current = photos;
  }, [photos]);

  const abortControllerRef =
    useRef<AbortController | null>(null);

  const isRunningRef = useRef(false);

  // Abort any in-flight upload on unmount

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  // Update a single local photo entry

  const handlePhotoUpdate = useCallback(
    (
      id: string,
      updates: Partial<LocalEventPhotoUpload>
    ): void => {
      setPhotos((previousPhotos) =>
        previousPhotos.map((photo) =>
          photo.id === id
            ? { ...photo, ...updates }
            : photo
        )
      );
    },
    []
  );

  // Add selected photos to the upload queue

  const addPhotos = useCallback(
    (files: File[] | FileList): void => {
      if (isRunningRef.current) {
        return;
      }

      const selectedFiles = Array.from(files);

      if (selectedFiles.length === 0) {
        return;
      }

      const newPhotos = createLocalPhotoUploads(
        selectedFiles
      );

      setPhotos((previousPhotos) => [
        ...previousPhotos,
        ...newPhotos,
      ]);

      setError(null);
    },
    []
  );

  // Start uploading queued photos

  const startUpload = useCallback(async (
    overridePhotos?: LocalEventPhotoUpload[]
  ): Promise<BulkEventPhotoUploadResult | null> => {
    if (!eventId || isRunningRef.current) {
      return null;
    }

    const currentPhotos = overridePhotos ?? photosRef.current;
    const hasQueued = currentPhotos.some(
      (photo) => photo.status === "QUEUED"
    );

    if (!hasQueued) {
      return null;
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;
    isRunningRef.current = true;
    setIsUploading(true);
    setError(null);

    try {
      const result = await uploadEventPhotos(
        eventId,
        currentPhotos,
        {
          onPhotoUpdate: handlePhotoUpdate,
          signal: controller.signal,
        }
      );

      return result;
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Failed to upload event photos";
      setError(message);
      return null;
    } finally {
      abortControllerRef.current = null;
      isRunningRef.current = false;
      setIsUploading(false);
    }
  }, [eventId, handlePhotoUpdate]);

  // Retry failed uploads (renews presigned URLs for those with photoId, re-queues preparation failures)

  const retryFailed = useCallback(async (): Promise<BulkEventPhotoUploadResult | null> => {
    if (!eventId || isRunningRef.current) {
      return null;
    }

    const currentPhotos = photosRef.current;

    const hasRecoverable = currentPhotos.some(
      (photo) =>
        photo.status === "FAILED" &&
        photo.failureStage !== "VALIDATION"
    );

    if (!hasRecoverable) {
      return null;
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;
    isRunningRef.current = true;
    setIsRetrying(true);
    setError(null);

    try {
      const result = await retryFailedEventPhotos(
        eventId,
        currentPhotos,
        {
          onPhotoUpdate: handlePhotoUpdate,
          signal: controller.signal,
        }
      );

      return result;
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Failed to retry event photos";
      setError(message);
      return null;
    } finally {
      abortControllerRef.current = null;
      isRunningRef.current = false;
      setIsRetrying(false);
    }
  }, [eventId, handlePhotoUpdate]);

  // Cancel active upload

  const cancelUpload = useCallback((): void => {
    abortControllerRef.current?.abort();
  }, []);

  // Remove a single non-active photo from the local queue

  const removePhoto = useCallback((id: string): void => {
    if (isRunningRef.current) {
      return;
    }

    setPhotos((previousPhotos) =>
      previousPhotos.filter((photo) => photo.id !== id)
    );
  }, []);

  // Clear completed local items

  const clearCompleted = useCallback((): void => {
    setPhotos((previousPhotos) =>
      previousPhotos.filter(
        (photo) => photo.status !== "COMPLETED"
      )
    );
  }, []);

  // Compute aggregated upload stats

  const stats = useMemo<EventPhotoUploadStats>(() => {
    let queued = 0;
    let preparing = 0;
    let uploading = 0;
    let verifying = 0;
    let completed = 0;
    let failed = 0;
    let retryable = 0;
    let totalBytes = 0;
    let uploadedBytes = 0;

    for (const photo of photos) {
      totalBytes += photo.file.size;
      uploadedBytes += Math.round(
        (photo.file.size * photo.progress) / 100
      );

      switch (photo.status) {
        case "QUEUED":
          queued += 1;
          break;
        case "PREPARING":
          preparing += 1;
          break;
        case "UPLOADING":
          uploading += 1;
          break;
        case "VERIFYING":
          verifying += 1;
          break;
        case "COMPLETED":
          completed += 1;
          break;
        case "FAILED":
          failed += 1;
          if (
            photo.failureStage !== "VALIDATION" &&
            Boolean(photo.photoId)
          ) {
            retryable += 1;
          }
          break;
      }
    }

    const overallProgress =
      totalBytes > 0
        ? Math.min(
            100,
            Math.round((uploadedBytes / totalBytes) * 100)
          )
        : 0;

    return {
      total: photos.length,
      queued,
      preparing,
      uploading,
      verifying,
      completed,
      failed,
      retryable,
      overallProgress,
      totalBytes,
      uploadedBytes,
    };
  }, [photos]);

  // Expose state and operations

  return {
    photos,
    stats,
    isUploading,
    isRetrying,
    error,
    addPhotos,
    startUpload,
    retryFailed,
    cancelUpload,
    removePhoto,
    clearCompleted,
  };
}
