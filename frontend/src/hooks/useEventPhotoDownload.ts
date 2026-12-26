import { useRef, useState } from "react";
import { toast } from "sonner";

import eventService  from "../services/eventService";

import type { EventPhoto } from "../types/event.types";

export const useEventPhotoDownload = (eventId: string) => {
  const [downloadingPhotoId, setDownloadingPhotoId] =
    useState<string | null>(null);

  const downloadingRef = useRef(false);

  const downloadPhoto = async (
    photo: EventPhoto
  ): Promise<void> => {
    if (downloadingRef.current) {
      return;
    }

    downloadingRef.current = true;
    setDownloadingPhotoId(photo._id);

    try {
      const response =
        await eventService.getClientEventPhotoDownloadUrl(
          eventId,
          photo._id
        );

      const { downloadUrl } = response.data;

      if (!downloadUrl) {
        throw new Error("Download URL not available");
      }

      const link = document.createElement("a");

      link.href = downloadUrl;
      link.download = photo.originalFilename;
      link.target = "_blank";
      link.rel = "noopener noreferrer";

      document.body.appendChild(link);

      link.click();

      link.remove();
    } catch {
      toast.error("Unable to download photograph");
    } finally {
      downloadingRef.current = false;
      setDownloadingPhotoId(null);
    }
  };

  return {
    downloadPhoto,
    downloadingPhotoId,
    downloading: downloadingPhotoId !== null,
  };
};